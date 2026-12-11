/**
 * Medical question answering and free-text translation through a real AI provider.
 * Provider is chosen from the environment: GEMINI_API_KEY (Google Gemini, has a free tier) or ANTHROPIC_API_KEY (Claude).
 * Without a key the app falls back to the built-in multilingual FAQ. Emergencies never go through the AI: they get a fixed message.
 */
const NAMES = { en: 'English', hi: 'Hindi', te: 'Telugu', ta: 'Tamil' };
export const provider = () => (process.env.GEMINI_API_KEY ? 'gemini' : process.env.ANTHROPIC_API_KEY ? 'claude' : 'none');

const L = (en, hi, te, ta) => ({ en, hi, te, ta });
export const EMERGENCY = L(
  'This may be an emergency. Call 108 for an ambulance now, or go to the nearest hospital at once. Do not wait.',
  'यह आपातकाल हो सकता है। अभी 108 पर एम्बुलेंस बुलाएँ या तुरंत नज़दीकी अस्पताल जाएँ। इंतज़ार न करें।',
  'ఇది అత్యవసర పరిస్థితి కావచ్చు. వెంటనే అంబులెన్స్ కోసం 108 కి కాల్ చేయండి, లేదా దగ్గరి ఆసుపత్రికి వెళ్లండి. ఆలస్యం చేయవద్దు.',
  'இது அவசர நிலையாக இருக்கலாம். உடனே ஆம்புலன்சுக்கு 108 ஐ அழைக்கவும், அல்லது அருகிலுள்ள மருத்துவமனைக்குச் செல்லுங்கள். காத்திருக்க வேண்டாம்.');
export const DISCLAIMER = L(
  'This is general information, not a diagnosis. Please see a doctor or health worker.',
  'यह सामान्य जानकारी है, निदान नहीं। कृपया डॉक्टर या स्वास्थ्य कार्यकर्ता से मिलें।',
  'ఇది సాధారణ సమాచారం మాత్రమే, రోగనిర్ధారణ కాదు. దయచేసి డాక్టర్ లేదా ఆరోగ్య కార్యకర్తను కలవండి.',
  'இது பொதுவான தகவல் மட்டுமே, நோயறிதல் அல்ல. மருத்துவர் அல்லது சுகாதாரப் பணியாளரைப் பாருங்கள்.');

const RED_FLAGS = [
  /chest pain|heart attack|can'?t breathe|cannot breathe|difficulty (in )?breathing|trouble breathing|breathless(ness)? at rest|not breathing|unconscious|fainted|passed out|severe bleeding|heavy bleeding|bleeding (a lot|heavily)|snake ?bite|poison|overdose|suicid|want to die|seizure|convulsion|\bfits\b|stroke|face droop|paraly[sz]ed|baby (is )?not moving|labou?r pain|swallowed (acid|kerosene)/i,
  /सीने में दर्द|साँस (नहीं|लेने में (बहुत )?तकलीफ़?)|बेहोश|साँप|ज़हर|जहर|खून (बहुत )?बह|दौरा|आत्महत्या|लकवा/,
  /ఛాతీ నొప్పి|ఊపిరి (ఆడ|తీసుకోలే)|స్పృహ|పాము|విషం|తీవ్ర రక్తస్రావం|ఫిట్స్|పక్షవాతం|ఆత్మహత్య/,
  /நெஞ்சு வலி|மூச்சு (விட|வாங்க)|மயக்கம்|பாம்பு|விஷம்|இரத்தப்போக்கு (அதிகம்)?|வலிப்பு|பக்கவாதம்|தற்கொலை/,
];
export const isEmergency = (q) => RED_FLAGS.some((re) => re.test(q));

const SYSTEM = (lang, patientContext = '') => `You are the health information assistant of Swasthya Setu, used by people in rural India, many with low health literacy.
Reply ONLY in ${NAMES[lang]}, in very simple words and short sentences, at most 140 words.
Rules:
- Always read the conversation history carefully so follow-up questions like "suggest me some to get rid of them", "what should I eat", or "tell me more" refer directly to the symptoms or topic discussed earlier.
- Give concrete, practical, safe general health suggestions: home-care steps, hydration/ORS, local Indian foods to eat or avoid, rest/sleep habits, hygiene, and warning signs. Do NOT diagnose. Do NOT give medicine doses and do NOT suggest prescription-only medicines.
- Say when to see a doctor or PHC/ASHA health worker (and what simple check-up or test they can ask for at a PHC). If the problem is severe, getting worse, lasts more than 2 or 3 days, or involves a baby, pregnancy, an older person or a long-term illness, tell them to visit a doctor soon.
- If there is any sign of an emergency (trouble breathing, chest pain, unconsciousness, heavy bleeding, seizure, snake bite, poisoning, serious pregnancy problems), tell them to call 108 at once.
- If you do not know, say so and advise asking a doctor. Never invent facts.
- Plain sentences only. No markdown, no bullet symbols.${patientContext ? `\nPatient profile context (for tailoring safe lifestyle advice only): ${patientContext}` : ''}`;

function cleanHistory(h) {
  const items = (Array.isArray(h) ? h : []).slice(-10).filter((x) => x && typeof x.text === 'string' && ['user', 'bot'].includes(x.role)).map((x) => ({ role: x.role, text: x.text.slice(0, 800) }));
  const out = [];
  for (const it of items) { if (!out.length && it.role !== 'user') continue; if (out.length && out[out.length - 1].role === it.role) out.pop(); out.push(it); }
  return out.length && out[out.length - 1].role === 'user' ? out.slice(0, -1) : out;
}

function cleanApiKey(k) {
  if (typeof k !== 'string') return null;
  const c = k.trim().replace(/^["']|["']$/g, '').trim();
  return c && c !== 'null' && c !== 'undefined' ? c : null;
}

async function gemini(system, history, question, maxTokens, customKey = null) {
  const cKey = cleanApiKey(customKey);
  const envKey = cleanApiKey(process.env.GEMINI_API_KEY);
  const keys = [cKey, envKey].filter((k, i, a) => k && a.indexOf(k) === i);
  if (!keys.length) throw new Error('No Gemini API key configured');
  const model = (process.env.GEMINI_MODEL && process.env.GEMINI_MODEL !== 'gemini-2.5-flash')
    ? process.env.GEMINI_MODEL
    : 'gemini-3-flash-preview';
  const generationConfig = { maxOutputTokens: Math.max(maxTokens, 1500), temperature: 0.3 };
  if (model.includes('2.5')) generationConfig.thinkingConfig = { thinkingBudget: 0 };
  else if (model.includes('gemini-3')) generationConfig.thinkingConfig = { thinkingLevel: 'minimal' };
  const payload = JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: [...history.map((h) => ({ role: h.role === 'user' ? 'user' : 'model', parts: [{ text: h.text }] })), { role: 'user', parts: [{ text: question }] }],
    generationConfig,
  });

  let lastStatus = 0;
  for (const key of keys) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: payload,
      signal: AbortSignal.timeout(25000),
    });
    if (r.ok) {
      const j = await r.json();
      return (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
    }
    lastStatus = r.status;
    if (![400, 401, 403].includes(r.status)) break;
  }
  throw new Error(`Gemini HTTP ${lastStatus}`);
}

async function claude(system, history, question, maxTokens) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5', max_tokens: maxTokens, system,
      messages: [...history.map((h) => ({ role: h.role === 'user' ? 'user' : 'assistant', content: h.text })), { role: 'user', content: question }],
    }),
    signal: AbortSignal.timeout(25000),
  });
  if (!r.ok) throw new Error(`Claude HTTP ${r.status}`);
  const j = await r.json();
  return (j.content || []).map((c) => c.text || '').join('').trim();
}

const run = (system, history, question, maxTokens = 500, customKey = null) =>
  (customKey || provider() === 'gemini' ? gemini(system, history, question, maxTokens, customKey) : claude(system, history, question, maxTokens));

export async function answerHealthQuestion(question, lang, history, customKey = null, patientContext = '') {
  return run(SYSTEM(lang, patientContext), cleanHistory(history), question.slice(0, 500), 500, customKey);
}

/** Translates short medical advice lines. Returns an array of the same length. */
export async function translateLines(lines, lang) {
  const system = `You translate short medical advice lines into ${NAMES[lang]} for rural patients. Keep numbers, dates, names and medicine names unchanged. Use simple everyday words. Reply with ONLY a JSON array of strings, the same length and order as the input.`;
  const raw = await run(system, [], JSON.stringify(lines), 1200);
  const m = raw.replace(/```json|```/g, '').match(/\[[\s\S]*\]/);
  const arr = m ? JSON.parse(m[0]) : null;
  if (!Array.isArray(arr) || arr.length !== lines.length) throw new Error('Bad translation format');
  return arr.map((x) => String(x));
}

const OCR_PROMPT = 'Transcribe all printed and handwritten text in this medical document exactly as written, line by line. Keep medicine names, doses, numbers and units exactly. Do not correct, interpret, summarise or add anything. If a word cannot be read, write [?]. Output plain text only.';

/** Reads a document photo (including handwriting) with a vision model. */
export async function transcribeImage(buffer, mime) {
  const data = buffer.toString('base64');
  if (provider() === 'gemini') {
    const model = (process.env.GEMINI_MODEL && process.env.GEMINI_MODEL !== 'gemini-2.5-flash')
      ? process.env.GEMINI_MODEL
      : 'gemini-3-flash-preview';
    const generationConfig = { maxOutputTokens: 3000, temperature: 0 };
    if (model.includes('2.5')) generationConfig.thinkingConfig = { thinkingBudget: 0 };
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ inlineData: { mimeType: mime, data } }, { text: OCR_PROMPT }] }], generationConfig }),
      signal: AbortSignal.timeout(60000),
    });
    if (!r.ok) throw new Error(`Gemini HTTP ${r.status}`);
    const j = await r.json();
    return (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
  }
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5', max_tokens: 3000, messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: mime, data } }, { type: 'text', text: OCR_PROMPT }] }] }),
    signal: AbortSignal.timeout(60000),
  });
  if (!r.ok) throw new Error(`Claude HTTP ${r.status}`);
  const j = await r.json();
  return (j.content || []).map((c) => c.text || '').join('').trim();
}
