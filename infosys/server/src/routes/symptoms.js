import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { asyncH, HttpError } from '../middleware/misc.js';
import { SYMPTOMS_LIST } from '../data/symptoms.js';
import { isEmergency, EMERGENCY } from '../services/medicalBot.js';

const NO_MATCH = {
  en: 'We could not match these symptoms to a known condition. Please describe them in more detail, or see a health worker or doctor. If it is severe or getting worse, call 108.',
  hi: 'हम इन लक्षणों को किसी ज्ञात बीमारी से नहीं मिला पाए। कृपया विस्तार से बताएँ, या स्वास्थ्य कार्यकर्ता या डॉक्टर से मिलें। गंभीर या बढ़ते लक्षण हों तो 108 पर कॉल करें।',
  te: 'ఈ లక్షణాలను తెలిసిన వ్యాధితో సరిపోల్చలేకపోయాం. దయచేసి మరింత వివరంగా చెప్పండి, లేదా ఆరోగ్య కార్యకర్త లేదా డాక్టర్‌ను కలవండి. తీవ్రంగా ఉంటే 108 కి కాల్ చేయండి.',
  ta: 'இந்த அறிகுறிகளை அறியப்பட்ட நோயுடன் பொருத்த முடியவில்லை. விரிவாக விவரியுங்கள், அல்லது சுகாதாரப் பணியாளர் அல்லது மருத்துவரைப் பாருங்கள். கடுமையாக இருந்தால் 108 ஐ அழைக்கவும்.',
};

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
  const text = typeof query === 'string' ? query.trim().slice(0, 500) : '';
  if (Array.isArray(symptomIds) && symptomIds.length > 0) {
    matched = SYMPTOMS_LIST.filter((s) => symptomIds.includes(s.id));
  } else if (text) {
    const q = text.toLowerCase();
    matched = SYMPTOMS_LIST.filter((s) =>
      s.id.toLowerCase() === q ||
      Object.values(s.title).some((t) => t && q.includes(t.toLowerCase())) ||
      Object.values(s.causes).some((c) => c && q.includes(c.toLowerCase())));
  }

  // Red-flag words in free text always mean emergency, whatever symptom matched.
  if (text && isEmergency(text)) {
    return res.json({
      severity: 'emergency', count: 0, matched: [], emergencyPhone: '108',
      message: EMERGENCY[lang], disclaimer: null,
    });
  }

  // No symptom matched: say so. Never invent a diagnosis from an unrelated item in the list.
  if (matched.length === 0) {
    return res.json({ severity: 'unknown', count: 0, matched: [], emergencyPhone: '108', message: NO_MATCH[lang], disclaimer: null });
  }

  const isEmergencyMatch = matched.some((m) => m.severity === 'emergency');
  const isModerate = matched.some((m) => m.severity === 'moderate');
  const overallSeverity = isEmergencyMatch ? 'emergency' : isModerate ? 'moderate' : 'mild';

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
    message: null,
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
