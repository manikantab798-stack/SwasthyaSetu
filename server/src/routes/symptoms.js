import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { asyncH, HttpError } from '../middleware/misc.js';
import { SYMPTOMS_LIST } from '../data/symptoms.js';

const r = Router();
r.use(protect);

const getLang = (l) => (['en', 'hi', 'te', 'ta'].includes(l) ? l : 'en');

// GET /api/symptoms : list available symptoms in requested language
r.get('/', (req, res) => {
  const lang = getLang(req.query.lang || req.user?.language);
  const localized = SYMPTOMS_LIST.map((s) => ({
    id: s.id,
    category: s.category,
    title: s.title[lang],
    severity: s.severity,
    description: s.description[lang],
    causes: s.causes[lang],
    homeCare: s.homeCare.map((item) => item[lang]),
    redFlags: s.redFlags.map((item) => item[lang]),
    doctorAdvice: s.doctorAdvice[lang]
  }));
  res.json({ symptoms: localized });
});

// POST /api/symptoms/triage : evaluate selected symptoms or spoken query
r.post('/triage', asyncH(async (req, res) => {
  const { symptomIds, query } = req.body || {};
  const lang = getLang(req.body?.lang || req.user?.language);

  let matched = [];
  if (Array.isArray(symptomIds) && symptomIds.length > 0) {
    matched = SYMPTOMS_LIST.filter((s) => symptomIds.includes(s.id));
  } else if (typeof query === 'string' && query.trim()) {
    const q = query.toLowerCase().trim();
    const words = q.split(/[\s,?.!।]+/).filter((w) => w.length >= 2);
    const scored = SYMPTOMS_LIST.map((s) => {
      const hay = [
        s.id,
        s.category,
        ...Object.values(s.title),
        ...Object.values(s.description),
        ...Object.values(s.causes)
      ].join(' ').toLowerCase();
      let score = 0;
      if (hay.includes(q)) score += q.length * 2;
      for (const w of words) {
        if (hay.includes(w)) score += w.length;
      }
      return { s, score };
    }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
    matched = scored.slice(0, 3).map((x) => x.s);
  }

  if (matched.length === 0) {
    // Default to general mild triage if no exact symptom matched
    matched = [SYMPTOMS_LIST[0]];
  }

  // Determine overall severity (emergency > moderate > mild)
  const isEmergency = matched.some((m) => m.severity === 'emergency');
  const isModerate = matched.some((m) => m.severity === 'moderate');
  const overallSeverity = isEmergency ? 'emergency' : isModerate ? 'moderate' : 'mild';

  const localized = matched.map((s) => ({
    id: s.id,
    title: s.title[lang],
    severity: s.severity,
    description: s.description[lang],
    causes: s.causes[lang],
    homeCare: s.homeCare.map((item) => item[lang]),
    redFlags: s.redFlags.map((item) => item[lang]),
    doctorAdvice: s.doctorAdvice[lang]
  }));

  res.json({
    severity: overallSeverity,
    count: localized.length,
    matched: localized,
    emergencyPhone: '108',
    disclaimer: {
      en: 'This is clinical health guidance and triage, not a definitive diagnosis. Always consult a healthcare provider.',
      hi: 'यह स्वास्थ्य मार्गदर्शन और ट्राइएज है, पक्का निदान नहीं। कृपया हमेशा डॉक्टर या स्वास्थ्य कार्यकर्ता से परामर्श लें।',
      te: 'ఇది ఆరోగ్య మార్గదర్శకత్వం మాత్రమే, ఖచ్చితమైన నిర్ధారణ కాదు. ఎల్లప్పుడూ వైద్యుడిని సంప్రదించండి.',
      ta: 'இது சுகாதார வழிகாட்டுதல் மட்டுமே, உறுதியான மருத்துவ நோயறிதல் அல்ல. எப்போதும் மருத்துவரை அணுகவும்.'
    }[lang]
  });
}));

export default r;
