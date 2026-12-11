import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { protect, requireAiConsent } from '../middleware/auth.js';
import { asyncH, HttpError } from '../middleware/misc.js';
import { FAQ, FALLBACK } from '../data/kb.js';
import { provider, isEmergency, answerHealthQuestion, translateLines, EMERGENCY, DISCLAIMER } from '../services/medicalBot.js';

const r = Router();
r.use(protect);
const limiter = rateLimit({ windowMs: 60 * 1000, max: 25, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many questions. Please wait a minute.' } });
const lang = (l) => (['en', 'hi', 'te', 'ta'].includes(l) ? l : 'en');

r.get('/status', (_req, res) => res.json({ provider: provider() }));

// POST /api/assistant/ask { question, lang, history }
r.post('/ask', limiter, asyncH(async (req, res) => {
  const { question, history } = req.body || {};
  const l = lang(req.body?.lang);
  if (typeof question !== 'string' || !question.trim()) throw new HttpError(400, 'Ask a question.');
  if (question.length > 500) throw new HttpError(400, 'Question is too long.');
  const p = provider();
  if (isEmergency(question)) return res.json({ answer: EMERGENCY[l], source: 'emergency', provider: p });
  const needsConsent = p !== 'none' && !req.user.consent?.ai;
  if (p !== 'none' && !needsConsent) {
    try {
      const a = await answerHealthQuestion(question, l, history);
      if (a) return res.json({ answer: `${a} ${DISCLAIMER[l]}`, source: 'ai', provider: p });
    } catch (e) { console.error('Medical bot error:', e.message); }
  }
  const low = question.toLowerCase();
  const hit = FAQ.find((f) => f.keys.some((k) => low.includes(k.toLowerCase())));
  res.json({ answer: (hit ? hit.a : FALLBACK)[l], source: 'faq', provider: p, needsConsent });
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
