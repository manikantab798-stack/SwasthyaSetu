const SARVAM_TTS_URL = 'https://api.sarvam.ai/text-to-speech';
const MAX_SARVAM_CHARS = 2000;
const MAX_FALLBACK_CHARS = 260;
const CACHE_LIMIT = 60;

const LANG_MAP = {
  en: 'en-IN',
  hi: 'hi-IN',
  te: 'te-IN',
  ta: 'ta-IN',
};

// Warm, clear Bulbul v3 voices tuned per language for natural healthcare narration
const DEFAULT_SPEAKERS = {
  en: 'priya',
  hi: 'ritu',
  te: 'kavitha',
  ta: 'shruti',
};

const audioCache = new Map();

export function normalizeTtsLang(lang) {
  const base = String(lang || 'en').split(/[-_]/)[0].toLowerCase();
  return LANG_MAP[base] ? base : 'en';
}

export function cleanTtsText(raw) {
  return String(raw || '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, ' ')
    .replace(/[*_`~#>•]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function hasSarvamTts() {
  return Boolean((process.env.SARVAM_API_KEY || '').trim());
}

export function ttsProvider() {
  return hasSarvamTts() ? 'sarvam' : 'google-fallback';
}

function getCachedAudio(key) {
  if (!audioCache.has(key)) return null;
  const val = audioCache.get(key);
  audioCache.delete(key);
  audioCache.set(key, val);
  return val;
}

function setCachedAudio(key, val) {
  if (audioCache.has(key)) audioCache.delete(key);
  audioCache.set(key, val);
  if (audioCache.size > CACHE_LIMIT) {
    const oldestKey = audioCache.keys().next().value;
    audioCache.delete(oldestKey);
  }
}

async function synthesizeWithSarvam({ text, lang, speaker, pace }) {
  const apiKey = (process.env.SARVAM_API_KEY || '').trim();
  if (!apiKey) return null;

  const model = (process.env.SARVAM_TTS_MODEL || 'bulbul:v3').trim();
  const targetLang = LANG_MAP[lang] || 'en-IN';
  const resolvedSpeaker = (speaker || process.env.SARVAM_TTS_SPEAKER || DEFAULT_SPEAKERS[lang] || 'priya').trim();
  const resolvedPace = Number.isFinite(pace) ? Math.min(2.0, Math.max(0.5, pace)) : 0.95;
  const clippedText = text.slice(0, MAX_SARVAM_CHARS);

  const cacheKey = `sarvam|${model}|${targetLang}|${resolvedSpeaker}|${resolvedPace}|${clippedText}`;
  const cached = getCachedAudio(cacheKey);
  if (cached) {
    return { buffer: cached, contentType: 'audio/mpeg', provider: 'sarvam', cached: true };
  }

  const payload = {
    text: clippedText,
    target_language_code: targetLang,
    model,
    speaker: resolvedSpeaker,
    output_audio_codec: 'mp3',
    pace: resolvedPace,
    speech_sample_rate: 24000,
    enable_preprocessing: true,
  };
  if (model.startsWith('bulbul:v3')) {
    payload.temperature = 0.55;
  }

  const res = await fetch(SARVAM_TTS_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-subscription-key': apiKey,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`Sarvam TTS HTTP ${res.status}: ${errBody.slice(0, 200)}`);
  }

  const data = await res.json();
  const b64 = Array.isArray(data?.audios) ? data.audios[0] : null;
  if (!b64) {
    throw new Error('Sarvam TTS returned empty audio payload');
  }

  const buffer = Buffer.from(b64, 'base64');
  if (!buffer.length) {
    throw new Error('Sarvam TTS decoded empty audio buffer');
  }

  setCachedAudio(cacheKey, buffer);
  return { buffer, contentType: 'audio/mpeg', provider: 'sarvam', cached: false };
}

async function synthesizeWithGoogleFallback({ text, lang }) {
  const clipped = text.slice(0, MAX_FALLBACK_CHARS);
  const cacheKey = `google|${lang}|${clipped}`;
  const cached = getCachedAudio(cacheKey);
  if (cached) {
    return { buffer: cached, contentType: 'audio/mpeg', provider: 'google-fallback', cached: true };
  }

  const clients = ['tw-ob', 'gtx'];
  let lastStatus = 502;

  for (const client of clients) {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(clipped)}&tl=${lang}&client=${client}`;
    try {
      const upstream = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          Referer: 'https://translate.google.com/',
        },
        signal: AbortSignal.timeout(10000),
      });
      if (!upstream.ok) {
        lastStatus = upstream.status;
        continue;
      }
      const buffer = Buffer.from(await upstream.arrayBuffer());
      if (buffer.length > 0) {
        setCachedAudio(cacheKey, buffer);
        return { buffer, contentType: 'audio/mpeg', provider: 'google-fallback', cached: false };
      }
    } catch {
      // try next fallback client
    }
  }

  const err = new Error(`Speech audio service unavailable (upstream ${lastStatus}).`);
  err.status = 502;
  throw err;
}

/**
 * Synthesize natural speech audio (MP3) using Sarvam AI Bulbul,
 * falling back to Google Translate TTS only if Sarvam is unconfigured or fails.
 */
export async function synthesizeSpeech({ text, lang = 'en', speaker, pace }) {
  const cleaned = cleanTtsText(text);
  const normLang = normalizeTtsLang(lang);

  if (hasSarvamTts()) {
    try {
      const sarvam = await synthesizeWithSarvam({ text: cleaned, lang: normLang, speaker, pace });
      if (sarvam) return sarvam;
    } catch (err) {
      console.warn('Sarvam TTS failed, falling back:', err.message);
    }
  }

  return synthesizeWithGoogleFallback({ text: cleaned, lang: normLang });
}
