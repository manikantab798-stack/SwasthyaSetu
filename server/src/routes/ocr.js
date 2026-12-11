import { Router } from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { protect } from '../middleware/auth.js';
import { asyncH, HttpError } from '../middleware/misc.js';
import { provider } from '../services/medicalBot.js';
import { transcribeHandwrittenPrescription, sanitizeApiKey } from '../services/handwritingOcr.js';
import { analyzeDocument, explainDocument } from '../services/nlp.js';

const r = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_q, f, cb) =>
    ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(f.mimetype)
      ? cb(null, true)
      : cb(new HttpError(400, 'Only JPG, PNG, WebP or PDF documents are accepted.'))
});

const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many scans. Please wait a minute.' }
});

// GET /api/ocr/config : check OCR & AI vision capabilities
r.get('/config', (req, res) => {
  const p = provider();
  res.json({
    provider: p,
    hasVisionAi: p !== 'none',
    models: {
      gemini: (process.env.GEMINI_MODEL && process.env.GEMINI_MODEL !== 'gemini-2.5-flash')
        ? process.env.GEMINI_MODEL
        : 'gemini-3-flash-preview',
      claude: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5'
    },
    handwritingEngine: 'multimodal-vision-and-hybrid-medical-lexicon',
    supportedLanguages: ['en', 'hi', 'te', 'ta']
  });
});

// POST /api/ocr/test-key : verify whether the configured or supplied Gemini key works with a live test message
r.post('/test-key', protect, asyncH(async (req, res) => {
  const customKey = sanitizeApiKey(req.headers['x-gemini-key'] || req.body?.apiKey);
  const envKey = sanitizeApiKey(process.env.GEMINI_API_KEY);
  const key = customKey || envKey;
  if (!key) {
    return res.status(400).json({ ok: false, error: 'No Gemini API key configured in server/.env or provided in request.' });
  }
  const model = (process.env.GEMINI_MODEL && process.env.GEMINI_MODEL !== 'gemini-2.5-flash')
    ? process.env.GEMINI_MODEL
    : 'gemini-3-flash-preview';
  const testPrompt = String(req.body?.message || 'Reply with: Gemini AI is working!').slice(0, 200);
  try {
    const rApi = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: testPrompt }] }],
          generationConfig: { maxOutputTokens: 256, temperature: 0 }
        }),
        signal: AbortSignal.timeout(15000)
      }
    );
    const body = await rApi.json().catch(() => ({}));
    if (!rApi.ok) {
      return res.status(rApi.status).json({
        ok: false,
        model,
        status: rApi.status,
        usedCustomKey: !!customKey,
        serverKeyAvailable: !!envKey,
        error: body.error?.message || `Gemini returned HTTP ${rApi.status}`
      });
    }
    const reply = (body.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
    return res.json({ ok: true, model, usedCustomKey: !!customKey, reply: reply || 'OK' });
  } catch (e) {
    return res.status(502).json({ ok: false, model, error: e.message });
  }
}));

// POST /api/ocr/handwriting & POST /api/ocr/ai : specialized handwriting recognition
const handleHandwritingOcr = asyncH(async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Please attach an image or PDF file of the prescription.');
  
  const customApiKey = req.headers['x-gemini-key'] || req.body?.apiKey || null;
  const targetLang = req.query.lang || req.body?.lang || req.user?.language || 'en';

  try {
    const ocrResult = await transcribeHandwrittenPrescription(
      req.file.buffer,
      req.file.mimetype,
      customApiKey
    );

    if (ocrResult.unavailable || !ocrResult.text) {
      return res.json({
        unavailable: true,
        text: '',
        structured: null,
        analysis: null,
        explanation: null,
        confidence: 0,
        method: 'none',
        provider: 'none'
      });
    }

    const analysis = analyzeDocument(ocrResult.text);

    // Merge high-precision structured data from Vision AI if available
    if (ocrResult.structured) {
      const s = ocrResult.structured;
      analysis.details = analysis.details || {};
      if (s.doctor && !analysis.details.doctor) analysis.details.doctor = s.doctor;
      if (s.patient?.name && !analysis.details.patient) analysis.details.patient = s.patient.name;
      if (s.patient?.age && !analysis.details.age) analysis.details.age = s.patient.age;
      if (s.patient?.date && !analysis.details.date) analysis.details.date = s.patient.date;

      if (s.docType && (!analysis.docType || analysis.docType === 'Unknown')) {
        analysis.docType = s.docType;
      }

      if (s.diagnosis && (!analysis.diagnosis || !analysis.diagnosis.length)) {
        analysis.diagnosis = Array.isArray(s.diagnosis) ? s.diagnosis : [s.diagnosis];
      }

      if (s.followUp && !analysis.followUp) {
        analysis.followUp = typeof s.followUp === 'string' ? s.followUp : (s.followUp.original || s.followUp.text || '');
      }

      if (Array.isArray(s.advice) && s.advice.length > 0) {
        analysis.advice = analysis.advice || [];
        const existingAdvice = new Set(analysis.advice.map((a) => (typeof a === 'string' ? a : a.original || a.text || '')));
        for (const adv of s.advice) {
          const advText = typeof adv === 'string' ? adv : (adv?.original || adv?.text || '');
          if (advText && !existingAdvice.has(advText)) {
            existingAdvice.add(advText);
            analysis.advice.push(advText);
          }
        }
      }

      // If text analysis missed medicines but Vision AI structured them
      if ((!analysis.medicines || analysis.medicines.length === 0) && Array.isArray(s.medicines) && s.medicines.length > 0) {
        analysis.medicines = s.medicines.map((m) => ({
          name: m.name?.replace(/^(Tab|Cap|Syp|Inj)\.?\s*/i, '') || m.name,
          form: m.form || (m.name?.match(/^(Tab|Cap|Syp|Inj)/i) ? m.name.match(/^(Tab|Cap|Syp|Inj)/i)[1].toLowerCase() : 'tablet'),
          dose: m.dose || m.strength || '',
          freq: m.freq || m.pattern || (m.frequency ? 'PATTERN' : 'OD'),
          pattern: m.pattern || m.frequency || '1-0-1',
          food: m.food || (m.frequency?.toLowerCase().includes('before') ? 'before' : m.frequency?.toLowerCase().includes('after') ? 'after' : null),
          days: m.days || (m.duration ? parseInt(m.duration, 10) || 5 : 5),
          times: m.times || (m.pattern === '1-0-1' ? ['08:00', '20:00'] : ['08:00']),
          purpose: m.purpose || ''
        }));
      }
    }

    const explanation = explainDocument(analysis, targetLang);

    res.json({
      text: ocrResult.text,
      structured: ocrResult.structured,
      analysis,
      explanation,
      confidence: ocrResult.confidence,
      method: ocrResult.method,
      provider: ocrResult.provider,
      model: ocrResult.model || null,
      invalidCustomKey: !!ocrResult.invalidCustomKey
    });
  } catch (e) {
    console.error('Handwriting OCR error:', e);
    throw new HttpError(500, `OCR processing failed: ${e.message}`);
  }
});

r.post('/handwriting', protect, limiter, upload.single('image'), handleHandwritingOcr);
r.post('/ai', protect, limiter, upload.single('image'), handleHandwritingOcr);

export default r;
