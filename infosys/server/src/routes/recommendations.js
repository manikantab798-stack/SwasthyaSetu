import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { asyncH } from '../middleware/misc.js';
import Document from '../models/Document.js';
import Medication from '../models/Medication.js';
import DoseLog from '../models/DoseLog.js';
import { computeAdherence } from '../services/adherence.js';

const r = Router();
r.use(protect);

const L = (en, hi, te, ta) => ({ en, hi, te, ta });
const getLang = (l) => (['en', 'hi', 'te', 'ta'].includes(l) ? l : 'en');

r.get('/', asyncH(async (req, res) => {
  const user = req.user;
  const lang = getLang(req.query.lang || user.language);

  const [docs, meds, doses] = await Promise.all([
    Document.find({ user: user.id }).sort({ createdAt: -1 }).limit(10),
    Medication.find({ user: user.id }),
    DoseLog.find({ user: user.id }).sort({ date: -1 }).limit(50)
  ]);

  const adherence = computeAdherence(meds, doses);

  // Recommendations array
  const recommendations = [];

  // 1. Medication Adherence Recommendation
  if (meds.length > 0) {
    if (adherence != null && adherence < 80) {
      recommendations.push({
        id: 'rec_adherence_warning',
        priority: 'high',
        category: 'adherence',
        title: {
          en: 'Improve Medication Adherence',
          hi: 'दवा समय पर लेने में सुधार करें',
          te: 'మందులు క్రమం తప్పకుండా వాడండి',
          ta: 'மருந்துகளை தவறாமல் உட்கொள்ளுங்கள்'
        }[lang],
        body: {
          en: `Your adherence is ${adherence}%. Missing doses can delay recovery or cause complications. Set up daily morning/night alarms or alert your family caregiver.`,
          hi: `आपकी दवा नियमितता ${adherence}% है। खुराक छूटने से बीमारी बढ़ सकती है। परिवार के सदस्य को याद दिलाने को कहें।`,
          te: `మీరు మందులు వేసుకునే శాతం ${adherence}%. మందులు మానడం వల్ల ఆరోగ్యం క్షీణించవచ్చు. కుటుంబ సభ్యుల సహాయం తీసుకోండి.`,
          ta: `உங்கள் மருந்து உட்கொள்ளும் அளவு ${adherence}%. மருந்துகளைத் தவிர்ப்பது உடல்நிலையைப் பாதிக்கலாம்.`
        }[lang],
        action: '/app/medications'
      });
    } else {
      recommendations.push({
        id: 'rec_adherence_good',
        priority: 'normal',
        category: 'adherence',
        title: {
          en: 'Excellent Medication Adherence',
          hi: 'बहुत बढ़िया! दवाइयाँ नियमित ले रहे हैं',
          te: 'చాలా బాగుంది! సమయానికి మందులు వాడుతున్నారు',
          ta: 'மிக நன்று! சரியான நேரத்தில் மருந்துகளை எடுக்கிறீர்கள்'
        }[lang],
        body: {
          en: `You have an adherence score of ${adherence || 100}%. Consistent timing keeps blood levels stable. Keep it up!`,
          hi: `आपकी नियमितता ${adherence || 100}% है। समय पर दवा लेने से शरीर जल्दी स्वस्थ होता है। ऐसे ही जारी रखें!`,
          te: `మీ క్రమశిక్షణ ${adherence || 100}%. సమయానికి మందులు వేసుకోవడం ఆరోగ్యాన్ని కాపాడుతుంది.`,
          ta: `உங்கள் மருந்து உட்கொள்ளும் விகிதம் ${adherence || 100}%. தொடர்ந்து சரியான நேரத்தில் எடுங்கள்.`
        }[lang],
        action: '/app/medications'
      });
    }
  }

  // 2. Condition-specific Dietary & Lifestyle Tips
  const allText = docs.map((d) => d.text || '').join(' ').toLowerCase();
  
  if (allText.includes('augmentin') || allText.includes('antibiotic') || allText.includes('amoxicillin')) {
    recommendations.push({
      id: 'rec_antibiotic_course',
      priority: 'high',
      category: 'prescription',
      title: {
        en: 'Finish Full Antibiotic Course',
        hi: 'एंटीबायोटिक का पूरा कोर्स खत्म करें',
        te: 'యాంటీబయాటిక్ కోర్సు పూర్తిగా వాడండి',
        ta: 'முழு நுண்ணுயிர்க்கொல்லி காலத்தையும் முடிக்கவும்'
      }[lang],
      body: {
        en: 'Even if your symptoms improve, do NOT stop taking antibiotics early. Stopping early causes bacterial resistance and infection recurrence.',
        hi: 'लक्षण ठीक लगने पर भी एंटीबायोटिक बीच में न छोड़ें। बीच में छोड़ने से कीटाणु दोबारा हमला करते हैं।',
        te: 'లక్షణాలు తగ్గినప్పటికీ యాంటీబయాటిక్స్ మధ్యలో ఆపవద్దు. ఆపితే ఇన్ఫెక్షన్ మళ్లీ తిరగబెడుతుంది.',
        ta: 'குணமடைந்தது போல் தோன்றினாலும் மருந்துகளை பாதியில் நிறுத்தாதீர்கள். தொற்று மீண்டும் வரலாம்.'
      }[lang],
      action: '/app/documents'
    });
  }

  if (allText.includes('enzoflam') || allText.includes('pain') || allText.includes('toothache') || allText.includes('dental')) {
    recommendations.push({
      id: 'rec_dental_care',
      priority: 'medium',
      category: 'lifestyle',
      title: {
        en: 'Dental & Pain Relief Guidance',
        hi: 'दाँत दर्द और दर्द निवारक सलाह',
        te: 'దంత సంరక్షణ మరియు నొప్పి నివారణ సలహా',
        ta: 'பல் பராமரிப்பு மற்றும் வலி நிவாரண வழிகாட்டுதல்'
      }[lang],
      body: {
        en: 'Always take pain relief medicines (like Enzoflam) AFTER food to protect stomach lining. Rinse mouth with warm salt water 3 times a day.',
        hi: 'दर्द की गोलियाँ (जैसे Enzoflam) हमेशा खाने के बाद ही लें ताकि पेट में गैस न बने। दिन में 3 बार गुनगुने नमक के पानी से कुल्ला करें।',
        te: 'కడుపులో మంట రాకుండా నొప్పి మాత్రలను (Enzoflam) ఎల్లప్పుడూ భోజనం తర్వాతే వేసుకోండి. రోజుకు 3 సార్లు ఉప్పు నీటితో పుక్కిలించండి.',
        ta: 'வயிற்றில் அமிலத்தன்மை வராமல் இருக்க வலி மாத்திரைகளை உணவுக்குப் பின்பே உட்கொள்ளவும். வெதுவெதுப்பான உப்பு நீரால் வாய் கொப்பளிக்கவும்.'
      }[lang],
      action: '/app/documents'
    });
  }

  if (allText.includes('metformin') || allText.includes('diabetes') || allText.includes('sugar')) {
    recommendations.push({
      id: 'rec_diabetes_care',
      priority: 'medium',
      category: 'chronic',
      title: {
        en: 'Daily Diabetes Monitoring & Foot Care',
        hi: 'मधुमेह: दैनिक पैर देखभाल और खानपान',
        te: 'మధుమేహం: పాదాల సంరక్షణ & ఆహార నియమాలు',
        ta: 'நீரிழிவு: தினசரி பாத பராமரிப்பு & உணவு முறை'
      }[lang],
      body: {
        en: 'Inspect your feet daily for cuts or blisters. Limit white rice and sweets; include leafy greens and whole grains. Check fasting blood sugar once a month.',
        hi: 'रोज़ अपने पैरों को देखें कि कहीं कोई घाव या छाला तो नहीं। सफ़ेद चावल कम करें और हरी सब्ज़ियाँ खाएँ। महीने में एक बार खाली पेट शुगर जाँचें।',
        te: 'రోజూ మీ పాదాలను పరిశీలించుకోండి. తెల్లటి అన్నం, స్వీట్లు తగ్గించి ఆకుకూరలు ఎక్కువగా తినండి. నెలకు ఒకసారి బ్లడ్ షుగర్ పరీక్షించండి.',
        ta: 'தினமும் பாதங்களில் காயங்கள் உள்ளதா எனப் பாருங்கள். இனிப்பு, வெள்ளை அரிசியைக் குறைத்து கீரைகள் உண்ணுங்கள்.'
      }[lang],
      action: '/app/education'
    });
  }

  // 3. Preventive Seasonal Recommendation
  recommendations.push({
    id: 'rec_seasonal_water',
    priority: 'normal',
    category: 'prevention',
    title: {
      en: 'Safe Water & Infection Prevention',
      hi: 'स्वच्छ पानी और मौसमी बीमारियों से बचाव',
      te: 'సురక్షిత తాగునీరు & ఇన్ఫెక్షన్ల నివారణ',
      ta: 'பாதுகாப்பான குடிநீர் & தொற்றுநோய் தடுப்பு'
    }[lang],
    body: {
      en: 'Drink only boiled or filtered water. Keep water vessels covered with a clean lid. Wash hands with soap before eating to prevent loose motions and typhoid.',
      hi: 'हमेशा उबला या छाना हुआ पानी पिएँ। पानी के बर्तनों को ढँक कर रखें। दस्त और टाइफाइड से बचने के लिए खाना खाने से पहले साबुन से हाथ धोएँ।',
      te: 'మరిగించి చల్లార్చిన నీటినే తాగండి. నీటి పాత్రలపై మూతలు ఉంచండి. విరేచనాలు రాకుండా భోజనానికి ముందు సబ్బుతో చేతులు కడుక్కోండి.',
      ta: 'காய்ச்சிய நீரையே குடியுங்கள். பாத்திரங்களை மூடி வையுங்கள். சாப்பிடுவதற்கு முன் சோப்பால் கைகளைக் கழுவுங்கள்.'
    }[lang],
    action: '/app/education'
  });

  res.json({
    recommendations,
    adherence,
    hasPrescriptions: docs.length > 0,
    activeMedsCount: meds.length
  });
}));

export default r;
