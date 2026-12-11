import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { protect, requireAiConsent } from '../middleware/auth.js';
import { asyncH, HttpError } from '../middleware/misc.js';
import { FAQ, FALLBACK, DEFAULT_SUGGESTIONS, matchContextualFaq } from '../data/kb.js';
import { SYMPTOMS_LIST } from '../data/symptoms.js';
import VoiceMessage from '../models/VoiceMessage.js';
import Medication from '../models/Medication.js';
import { provider, isEmergency, answerHealthQuestion, translateLines, EMERGENCY, DISCLAIMER } from '../services/medicalBot.js';
import { cleanTtsText, normalizeTtsLang, synthesizeSpeech, ttsProvider } from '../services/tts.js';

const r = Router();
const ttsLimiter = rateLimit({ windowMs: 60 * 1000, max: 90, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many audio requests. Please wait a minute.' } });
const lang = (l) => (['en', 'hi', 'te', 'ta'].includes(l) ? l : 'en');

// POST /api/assistant/tts { text, lang, speaker?, pace? } -> audio/mpeg (Sarvam AI natural voice with fallback)
r.post('/tts', ttsLimiter, asyncH(async (req, res) => {
  const raw = cleanTtsText(typeof req.body?.text === 'string' ? req.body.text : '');
  if (!raw) throw new HttpError(400, 'Text is required.');
  const tl = lang(normalizeTtsLang(req.body?.lang));
  const pace = req.body?.pace != null ? Number(req.body.pace) : undefined;
  const speaker = typeof req.body?.speaker === 'string' ? req.body.speaker.trim() : undefined;

  let result;
  try {
    result = await synthesizeSpeech({ text: raw, lang: tl, speaker, pace });
  } catch (err) {
    throw new HttpError(err.status || 502, err.message || 'Speech audio service unavailable.');
  }

  res.set('Content-Type', result.contentType || 'audio/mpeg');
  res.set('Cache-Control', 'public, max-age=86400');
  res.set('X-TTS-Provider', result.provider);
  res.send(result.buffer);
}));

r.use(protect);
const limiter = rateLimit({ windowMs: 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many questions. Please wait a minute.' } });

function matchSymptomCatalog(question, l) {
  const low = String(question || '').toLowerCase();
  const words = low.split(/[\s,?.!।]+/).filter((w) => w.length >= 3);
  if (!words.length) return null;

  let bestSym = null;
  let bestSymScore = 0;
  for (const s of SYMPTOMS_LIST) {
    const hay = [
      s.title.en, s.title.hi, s.title.te, s.title.ta,
      s.description.en, s.description.hi, s.description.te, s.description.ta,
      s.category
    ].join(' ').toLowerCase();
    let score = 0;
    for (const w of words) {
      if (hay.includes(w)) score += w.length;
    }
    if (score > bestSymScore) {
      bestSymScore = score;
      bestSym = s;
    }
  }

  if (bestSym && bestSymScore >= 4) {
    const title = bestSym.title[l] || bestSym.title.en;
    const care = bestSym.homeCare.slice(0, 2).map((c) => c[l] || c.en).join(' ');
    const adv = bestSym.doctorAdvice[l] || bestSym.doctorAdvice.en;
    return {
      answer: `${title}: ${care} ${adv}`,
      topic: bestSym.category || bestSym.id,
      suggestions: DEFAULT_SUGGESTIONS[l] || DEFAULT_SUGGESTIONS.en,
    };
  }
  return null;
}

function matchKnowledgeBase(question, l, history = [], lastTopic = null) {
  // 1. Contextual FAQ match (handles follow-ups like "suggest me some to get rid of them")
  const ctxMatch = matchContextualFaq(question, l, history, lastTopic);
  if (ctxMatch) return ctxMatch;

  // 2. Fall back to full Clinical Symptoms catalog
  const symMatch = matchSymptomCatalog(question, l);
  if (symMatch) return symMatch;

  return null;
}

function suggestionsForTopic(topicId, l) {
  const faqItem = topicId ? FAQ.find((f) => f.id === topicId) : null;
  return (faqItem?.followUps && (faqItem.followUps[l] || faqItem.followUps.en))
    || DEFAULT_SUGGESTIONS[l]
    || DEFAULT_SUGGESTIONS.en;
}

r.get('/status', (_req, res) => res.json({ provider: provider(), ttsProvider: ttsProvider() }));

// GET /api/assistant/history : persistent voice/chat conversation for the logged-in user
r.get('/history', asyncH(async (req, res) => {
  const rows = await VoiceMessage.find({ user: req.user.id }).sort({ createdAt: -1 }).limit(50);
  const messages = rows.reverse().map((m) => ({
    id: m.id,
    who: m.role === 'user' ? 'me' : 'bot',
    text: m.text,
    lang: m.lang,
    source: m.source,
    topic: m.topic,
    suggestions: m.suggestions || [],
    createdAt: m.createdAt,
  }));
  const lastWithTopic = [...messages].reverse().find((m) => m.topic && m.topic !== 'greeting');
  res.json({ messages, topic: lastWithTopic?.topic || null });
}));

// DELETE /api/assistant/history : clear conversation history
r.delete('/history', asyncH(async (req, res) => {
  await VoiceMessage.deleteMany({ user: req.user.id });
  res.json({ ok: true });
}));

// POST /api/assistant/ask { question, lang, history }
r.post('/ask', limiter, asyncH(async (req, res) => {
  const { question, history } = req.body || {};
  const l = lang(req.body?.lang || req.user?.language);
  if (typeof question !== 'string' || !question.trim()) throw new HttpError(400, 'Ask a question.');
  const q = question.trim();
  if (q.length > 500) throw new HttpError(400, 'Question is too long.');

  const customKey = req.headers['x-gemini-key'] || null;
  const p = customKey ? 'gemini' : provider();

  // Load persisted history from DB so context works across page changes & reloads
  const savedRows = await VoiceMessage.find({ user: req.user.id }).sort({ createdAt: -1 }).limit(12);
  const dbHistory = savedRows.reverse().map((m) => ({ role: m.role, text: m.text, topic: m.topic }));
  const clientHistory = Array.isArray(history) ? history : [];
  const mergedHistory = dbHistory.length >= clientHistory.length ? dbHistory : clientHistory;
  const lastTopic = [...mergedHistory].reverse().find((m) => m.topic && m.topic !== 'greeting')?.topic || null;

  let answer;
  let source = 'faq';
  let topic = lastTopic;
  let suggestions = DEFAULT_SUGGESTIONS[l] || DEFAULT_SUGGESTIONS.en;
  let needsConsent = false;

  if (isEmergency(q)) {
    answer = EMERGENCY[l];
    source = 'emergency';
    topic = 'emergency';
    suggestions = [];
  } else {
    const ctxFaq = matchContextualFaq(q, l, mergedHistory, lastTopic);
    if (ctxFaq?.topic) topic = ctxFaq.topic;

    needsConsent = p !== 'none' && !req.user.consent?.ai;
    let aiAnswered = false;
    if (p !== 'none' && !needsConsent) {
      try {
        const meds = await Medication.find({ user: req.user.id }).select('name dose').limit(8);
        const ctxParts = [];
        if (req.user.condition) ctxParts.push(`Condition: ${req.user.condition}`);
        if (meds.length) ctxParts.push(`Current medicines: ${meds.map((m) => `${m.name} ${m.dose || ''}`.trim()).join(', ')}`);
        const a = await answerHealthQuestion(q, l, mergedHistory, customKey, ctxParts.join('; '));
        if (a) {
          answer = `${a} ${DISCLAIMER[l]}`;
          source = 'ai';
          suggestions = suggestionsForTopic(topic, l);
          aiAnswered = true;
        }
      } catch (e) {
        console.error('Medical bot error:', e.message);
      }
    }

    if (!aiAnswered) {
      const kbMatch = ctxFaq || matchKnowledgeBase(q, l, mergedHistory, lastTopic);
      if (kbMatch) {
        answer = kbMatch.answer;
        source = 'faq';
        topic = kbMatch.topic || topic;
        suggestions = kbMatch.suggestions || suggestionsForTopic(topic, l);
      } else {
        answer = FALLBACK[l];
        source = 'fallback';
        suggestions = DEFAULT_SUGGESTIONS[l] || DEFAULT_SUGGESTIONS.en;
      }
    }
  }

  // Persist both user question and bot response to MongoDB
  try {
    await VoiceMessage.insertMany([
      { user: req.user.id, role: 'user', text: q, lang: l, source: 'app', topic },
      { user: req.user.id, role: 'bot', text: answer, lang: l, source, topic, suggestions },
    ]);
  } catch (e) {
    console.error('Failed to persist voice message:', e.message);
  }

  res.json({
    answer,
    source,
    provider: p,
    needsConsent,
    topic,
    suggestions,
  });
}));

// POST /api/assistant/translate { lines, lang } : translate free-text advice using the AI provider
r.post('/translate', limiter, requireAiConsent, asyncH(async (req, res) => {
  const lines = Array.isArray(req.body?.lines) ? req.body.lines.filter((x) => typeof x === 'string').map((x) => x.slice(0, 300)).slice(0, 20) : [];
  const l = lang(req.body?.lang);
  if (!lines.length) return res.json({ translations: [] });
  if (provider() === 'none') return res.status(503).json({ message: 'No AI provider configured.' });
  try { res.json({ translations: await translateLines(lines, l), provider: provider() }); }
  catch (e) { console.error('Translate error:', e.message); res.status(502).json({ message: 'Translation service failed.' }); }
}));

export default r;
