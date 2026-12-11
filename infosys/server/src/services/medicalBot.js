/**
 * Real AI providers for: health questions (suggestions), translating advice, and reading handwritten or
 * photographed medical documents into structured data.
 *
 * Provider choice (first match wins, or set AI_PROVIDER=openai|gemini|claude):
 *   OPENAI_API_KEY    -> OpenAI (gpt-4o-mini by default; vision + JSON output)
 *   GEMINI_API_KEY    -> Google Gemini
 *   ANTHROPIC_API_KEY -> Anthropic Claude
 * With no key, the app falls back to its built-in rules and FAQ.
 */
const NAMES = { en: 'English', hi: 'Hindi', te: 'Telugu', ta: 'Tamil' };
const env = (k, d = '') => (process.env[k] || d).trim();

export function provider() {
  const forced = env('AI_PROVIDER').toLowerCase();
  if (forced && ['openai', 'gemini', 'claude'].includes(forced)) return forced;
  if (env('OPENAI_API_KEY')) return 'openai';
  if (env('GEMINI_API_KEY')) return 'gemini';
  if (env('ANTHROPIC_API_KEY')) return 'claude';
  return 'none';
}
export const providerLabel = (p) => ({ openai: 'OpenAI', gemini: 'Gemini', claude: 'Claude', none: '' })[p] || p;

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

const SYSTEM = (lang) => `You are the health information assistant of Swasthya Setu, used by people in rural India, many with low health literacy.
Reply ONLY in ${NAMES[lang]}, in very simple words and short sentences, at most 120 words.
Rules:
- Give general health information, simple home-care steps and warning signs. Do NOT diagnose. Do NOT give medicine doses and do NOT suggest prescription-only medicines.
- Say when to see a doctor or health worker. If the problem is severe, getting worse, lasts more than 2 or 3 days, or involves a baby, pregnancy, an older person or a long-term illness, tell them to visit a doctor soon.
- If there is any sign of an emergency (trouble breathing, chest pain, unconsciousness, heavy bleeding, seizure, snake bite, poisoning, serious pregnancy problems), tell them to call 108 at once.
- If you do not know, say so and advise asking a doctor. Never invent facts.
- Plain sentences only. No markdown, no bullet symbols.`;

function cleanHistory(h) {
  const items = (Array.isArray(h) ? h : []).slice(-6).filter((x) => x && typeof x.text === 'string' && ['user', 'bot'].includes(x.role)).map((x) => ({ role: x.role, text: x.text.slice(0, 600) }));
  const out = [];
  for (const it of items) { if (!out.length && it.role !== 'user') continue; if (out.length && out[out.length - 1].role === it.role) out.pop(); out.push(it); }
  return out.length && out[out.length - 1].role === 'user' ? out.slice(0, -1) : out;
}

const timeout = (ms) => AbortSignal.timeout(ms);
async function ok(r, name) { if (!r.ok) { const body = await r.text().catch(() => ''); throw new Error(`${name} HTTP ${r.status} ${body.slice(0, 200)}`); } return r.json(); }

/* ---------------- OpenAI ---------------- */
const openaiModel = () => env('OPENAI_MODEL', 'gpt-4o-mini');
const openaiVisionModel = () => env('OPENAI_VISION_MODEL', openaiModel());
function openaiBody(model, extra) { const b = { model, ...extra }; if (/^gpt-4/.test(model)) b.temperature = 0.2; return b; }
async function openaiChat(system, history, question, maxTokens) {
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env('OPENAI_API_KEY')}` },
    body: JSON.stringify(openaiBody(openaiModel(), {
      max_completion_tokens: maxTokens,
      messages: [{ role: 'system', content: system }, ...history.map((h) => ({ role: h.role === 'user' ? 'user' : 'assistant', content: h.text })), { role: 'user', content: question }],
    })),
    signal: timeout(30000),
  });
  const j = await ok(r, 'OpenAI');
  return (j.choices?.[0]?.message?.content || '').trim();
}
async function openaiVision(buffer, mime, prompt, schema) {
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env('OPENAI_API_KEY')}` },
    body: JSON.stringify(openaiBody(openaiVisionModel(), {
      max_completion_tokens: 4000,
      messages: [{ role: 'user', content: [
        { type: 'text', text: prompt },
        { type: 'image_url', image_url: { url: `data:${mime};base64,${buffer.toString('base64')}`, detail: 'high' } },
      ] }],
      response_format: { type: 'json_schema', json_schema: { name: 'medical_document', strict: true, schema } },
    })),
    signal: timeout(90000),
  });
  const j = await ok(r, 'OpenAI');
  return (j.choices?.[0]?.message?.content || '').trim();
}

/* ---------------- Gemini ---------------- */
async function geminiCall(body, maxTokens, json = false, key = env('GEMINI_API_KEY')) {
  const model = env('GEMINI_MODEL', 'gemini-2.5-flash');
  const generationConfig = { maxOutputTokens: maxTokens, temperature: 0.2 };
  if (json) generationConfig.responseMimeType = 'application/json';
  if (model.includes('2.5')) generationConfig.thinkingConfig = { thinkingBudget: 0 };
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({ ...body, generationConfig }), signal: timeout(90000),
  });
  const j = await ok(r, 'Gemini');
  return (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
}
async function geminiChat(system, history, question, maxTokens) {
  return geminiCall({
    systemInstruction: { parts: [{ text: system }] },
    contents: [...history.map((h) => ({ role: h.role === 'user' ? 'user' : 'model', parts: [{ text: h.text }] })), { role: 'user', parts: [{ text: question }] }],
  }, maxTokens);
}
async function geminiVision(buffer, mime, prompt, key) {
  return geminiCall({ contents: [{ role: 'user', parts: [{ inline_data: { mime_type: mime, data: buffer.toString('base64') } }, { text: prompt }] }] }, 4000, true, key);
}

/* ---------------- Claude ---------------- */
async function claudeCall(body) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': env('ANTHROPIC_API_KEY'), 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: env('ANTHROPIC_MODEL', 'claude-haiku-5-5'), ...body }), signal: timeout(90000),
  });
  const j = await ok(r, 'Claude');
  return (j.content || []).map((c) => c.text || '').join('').trim();
}
async function claudeChat(system, history, question, maxTokens) {
  return claudeCall({ max_tokens: maxTokens, system, messages: [...history.map((h) => ({ role: h.role === 'user' ? 'user' : 'assistant', content: h.text })), { role: 'user', content: question }] });
}
async function claudeVision(buffer, mime, prompt) {
  return claudeCall({ max_tokens: 4000, messages: [{ role: 'user', content: [
    { type: 'image', source: { type: 'base64', media_type: mime, data: buffer.toString('base64') } }, { type: 'text', text: prompt } ] }] });
}

/* ---------------- dispatch ---------------- */
async function chat(system, history, question, maxTokens) {
  const p = provider();
  if (p === 'openai') return openaiChat(system, history, question, maxTokens);
  if (p === 'gemini') return geminiChat(system, history, question, maxTokens);
  return claudeChat(system, history, question, maxTokens);
}

export async function answerHealthQuestion(question, lang, history) {
  return chat(SYSTEM(lang), cleanHistory(history), question.slice(0, 500), 500);
}

/** Translates short medical advice lines. Returns an array of the same length. */
export async function translateLines(lines, lang) {
  const system = `You translate short medical advice lines into ${NAMES[lang]} for rural patients. Keep numbers, dates, names and medicine names unchanged. Use simple everyday words. Reply with ONLY a JSON array of strings, the same length and order as the input.`;
  const raw = await chat(system, [], JSON.stringify(lines), 1200);
  const m = raw.replace(/```json|```/g, '').match(/\[[\s\S]*\]/);
  const arr = m ? JSON.parse(m[0]) : null;
  if (!Array.isArray(arr) || arr.length !== lines.length) throw new Error('Bad translation format');
  return arr.map((x) => String(x));
}

/* ---------------- handwritten and printed document reading ---------------- */
const str = { type: 'string' };
const nstr = { type: ['string', 'null'] };
export const DOCUMENT_SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['transcript', 'docType', 'patient', 'diagnosis', 'medicines', 'advice', 'followUpDays', 'labs', 'unreadable'],
  properties: {
    transcript: { type: 'string', description: 'Every line of text on the page, exactly as written, top to bottom. Use [?] for words you cannot read.' },
    docType: { type: 'string', enum: ['Prescription', 'Discharge summary', 'Medical report', 'Unknown'] },
    patient: { type: 'object', additionalProperties: false, required: ['name', 'age', 'date', 'doctor'], properties: { name: nstr, age: nstr, date: nstr, doctor: nstr } },
    diagnosis: { type: 'array', items: str },
    medicines: { type: 'array', items: { type: 'object', additionalProperties: false,
      required: ['name', 'form', 'dose', 'frequency', 'food', 'days'],
      properties: {
        name: { type: 'string', description: 'Medicine name exactly as written on the page. Never invent a medicine that is not on the page.' },
        form: { type: 'string', enum: ['tablet', 'capsule', 'syrup', 'injection', 'ointment', 'drops', 'sachet', 'unknown'] },
        dose: { type: ['string', 'null'], description: 'Strength with unit, for example 500 mg' },
        frequency: { type: ['string', 'null'], description: 'How often as written: for example 1-0-1, BD, TDS, OD, HS, SOS, twice a day. null if not written.' },
        food: { type: 'string', enum: ['before', 'after', 'with', 'unknown'] },
        days: { type: ['integer', 'null'] },
      } } },
    advice: { type: 'array', items: str },
    followUpDays: { type: ['integer', 'null'] },
    labs: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['name', 'value', 'unit', 'referenceRange'],
      properties: { name: str, value: nstr, unit: nstr, referenceRange: nstr } } },
    unreadable: { type: 'array', items: str, description: 'Short notes about parts you could not read' },
  },
};

const READ_PROMPT = `You are reading a photo of a medical document from India: a doctor's prescription (often handwritten), a hospital discharge summary, or a lab report.
Read ONLY what is actually written on the page. Do not guess, do not complete unclear words from general knowledge, and do not add medicines or tests that are not written.
Fill the transcript with every line you can see. Copy medicine names, doses, numbers and units exactly. Mark unclear words as [?].
Return the JSON object described by the schema. Use null for anything not written. Dates as written.`;

/** Reads a document image with the configured vision AI. Returns the raw structured object (validated by the caller). */
export async function readDocumentImage(buffer, mime, { geminiKey = null } = {}) {
  const p = geminiKey ? 'gemini' : provider();
  let raw;
  if (p === 'openai') raw = await openaiVision(buffer, mime, READ_PROMPT, DOCUMENT_SCHEMA);
  else if (p === 'gemini') raw = await geminiVision(buffer, mime, READ_PROMPT + '\nReturn JSON matching this schema:\n' + JSON.stringify(DOCUMENT_SCHEMA), geminiKey || env('GEMINI_API_KEY'));
  else raw = await claudeVision(buffer, mime, READ_PROMPT + '\nReturn ONLY a JSON object matching this schema, no other text:\n' + JSON.stringify(DOCUMENT_SCHEMA));
  return extractJson(raw);
}

export function extractJson(raw) {
  const clean = String(raw || '').replace(/```json|```/g, '').trim();
  try { return JSON.parse(clean); } catch { /* fall through */ }
  const a = clean.indexOf('{'), b = clean.lastIndexOf('}');
  if (a >= 0 && b > a) return JSON.parse(clean.slice(a, b + 1));
  throw new Error('AI did not return JSON');
}
