import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { asyncH, HttpError } from '../middleware/misc.js';
import { parsePrescription, explain } from '../services/nlp.js';
import TranslationLog from '../models/TranslationLog.js';

const r = Router();
r.use(protect);

// POST /api/translate { text, lang } -> { parsed, result }
// Module 2 engine: extraction + simplification + translation. Swap services/nlp.js for an ML/LLM service later.
r.post('/', asyncH(async (req, res) => {
  const { text, lang } = req.body || {};
  if (typeof text !== 'string' || !text.trim()) throw new HttpError(400, 'Paste some prescription text first.');
  if (!['en', 'hi', 'te', 'ta'].includes(lang)) throw new HttpError(400, 'Unsupported language.');
  const parsed = parsePrescription(text.slice(0, 20000));
  if (!parsed.medicines.length && !parsed.conditions.length) return res.json({ empty: true });
  const result = explain(parsed, lang);
  TranslationLog.create({ user: req.user.id, lang, medicines: parsed.medicines.length, conditions: parsed.conditions.length }).catch(() => {});
  res.json({ parsed, result });
}));

export default r;
