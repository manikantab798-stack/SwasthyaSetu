import { Router } from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { protect, requireAiConsent } from '../middleware/auth.js';
import { asyncH, HttpError } from '../middleware/misc.js';
import { provider, providerLabel } from '../services/medicalBot.js';
import { transcribeHandwrittenPrescription } from '../services/handwritingOcr.js';
import { explainDocument } from '../services/nlp.js';

const r = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_q, f, cb) => (['image/jpeg', 'image/png', 'image/webp'].includes(f.mimetype)
    ? cb(null, true)
    : cb(new HttpError(400, 'Only JPG, PNG or WebP images are accepted.'))),
});
const limiter = rateLimit({ windowMs: 60 * 1000, max: 12, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many scans. Please wait a minute.' } });

// GET /api/ocr/config : which AI reader is configured on the server
r.get('/config', protect, (_req, res) => {
  const p = provider();
  res.json({
    provider: p,
    providerName: providerLabel(p),
    hasVisionAi: p !== 'none',
    models: {
      openai: process.env.OPENAI_VISION_MODEL || process.env.OPENAI_MODEL || 'gpt-4o-mini',
      gemini: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
      claude: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
    },
    handwritingEngine: 'vision-ai-structured-reading',
    supportedLanguages: ['en', 'hi', 'te', 'ta'],
  });
});

// POST /api/ocr/handwriting (also /ai): multipart "image". Needs AI consent.
// Optional: a Gemini key the user supplies (header x-gemini-key). It is used for this request only and is never stored.
const handleReading = asyncH(async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Please attach a photo of the document.');
  const userKey = String(req.headers['x-gemini-key'] || '').trim();
  const customGeminiKey = userKey.length >= 20 && userKey.length <= 200 ? userKey : null;
  const lang = ['en', 'hi', 'te', 'ta'].includes(req.query.lang) ? req.query.lang : (req.user?.language || 'en');
  const out = await transcribeHandwrittenPrescription(req.file.buffer, req.file.mimetype, customGeminiKey);
  res.json({
    text: out.text,
    structured: out.structured,
    analysis: out.analysis,
    explanation: explainDocument(out.analysis, lang),
    unverified: out.unverified,
    method: out.method,
    provider: out.provider,
  });
});

r.post('/handwriting', protect, requireAiConsent, limiter, upload.single('image'), handleReading);
r.post('/ai', protect, requireAiConsent, limiter, upload.single('image'), handleReading);

export default r;
