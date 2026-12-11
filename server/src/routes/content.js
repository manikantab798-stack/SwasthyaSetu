import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { FIRST_AID, EDU, FAQ } from '../data/kb.js';

const r = Router();
r.use(protect);
r.get('/education', (_req, res) => res.json({ education: EDU }));
r.get('/first-aid', (_req, res) => res.json({ firstAid: FIRST_AID }));
r.get('/faq', (_req, res) => res.json({ faq: FAQ }));
export default r;
