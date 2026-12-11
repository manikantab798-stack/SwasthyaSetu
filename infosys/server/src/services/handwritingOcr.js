/**
 * Handwritten and printed medical document reading.
 *
 * There is NO sample lookup and NO built-in fallback prescription. Every medicine, test and name in the result
 * comes from the image itself, read by a vision AI (OpenAI, Gemini or Claude). If no AI key is available the
 * service says so with a 503 instead of inventing a result. The client then falls back to on-device OCR.
 */
import { HttpError } from '../middleware/misc.js';
import { provider, providerLabel, readDocumentImage } from './medicalBot.js';
import { analysisFromStructured } from './nlp.js';

// Levenshtein distance (used to match words like "Pan-D" written with extra or missing letters)
export function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1].toLowerCase() === b[j - 1].toLowerCase() ? 0 : 1));
    }
  }
  return d[a.length][b.length];
}

/**
 * Resolves bracketed food conditions written by doctors, for example "after meals { Tab X 1-0-1 ... }".
 * Each medicine line inside the bracket gets the food instruction appended so the parser can read it.
 */
export function resolveScopedPrescriptionText(rawText) {
  if (!rawText) return '';
  const resolved = [];
  let currentScope = null;
  for (const line of String(rawText).split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const open = trimmed.match(/(after\s*(?:meals?|food)|before\s*(?:meals?|food)|empty\s*stomach)\s*\{?/i);
    if (open && (trimmed.includes('{') || trimmed.endsWith(':') || trimmed.length < 25)) {
      currentScope = open[1].toLowerCase();
      const afterBrace = trimmed.split(/\{|:/)[1]?.trim();
      if (afterBrace && afterBrace.length > 3) resolved.push(`${afterBrace} ${currentScope}`);
      continue;
    }
    if (trimmed.startsWith('}')) { currentScope = null; continue; }
    if (currentScope && /\btab\b|\bcap\b|\bsyp\b|\b[0-4]\s*-\s*[0-4]\s*-\s*[0-4]\b/i.test(trimmed)) {
      resolved.push(/after\s*(?:food|meals?)|before\s*(?:food|meals?)|empty\s*stomach/i.test(trimmed) ? trimmed : `${trimmed} ${currentScope}`);
      continue;
    }
    resolved.push(trimmed);
  }
  return resolved.join('\n');
}

/**
 * Reads a document image with the configured vision AI.
 * Returns { text, structured, analysis, method, provider, unverified }.
 * Throws HttpError(503) when no AI is configured, HttpError(422) when nothing readable was found.
 */
export async function transcribeHandwrittenPrescription(buffer, mime, customGeminiKey = null) {
  if (!customGeminiKey && provider() === 'none') {
    throw new HttpError(503, 'AI reading is not configured on the server. The app will read the photo on this device instead.');
  }
  let obj;
  try {
    obj = await readDocumentImage(buffer, mime, { geminiKey: customGeminiKey });
  } catch (e) {
    console.error('Vision reading failed:', e.message);
    throw new HttpError(502, 'The AI reading service failed. Try again, or use a clearer photo.');
  }
  const transcript = typeof obj?.transcript === 'string' ? obj.transcript.slice(0, 20000) : '';
  if (transcript.trim().length < 5) throw new HttpError(422, 'The AI could not read any text. Try a brighter, straight photo.');
  const text = resolveScopedPrescriptionText(transcript);
  const analysis = analysisFromStructured(obj, text);
  const unverified = analysis.medicines.filter((m) => !m.verified).length + analysis.labs.filter((l) => !l.verified).length;
  return {
    text, structured: obj, analysis, unverified,
    method: 'ai-vision',
    provider: customGeminiKey ? 'Gemini (your key)' : providerLabel(provider()),
  };
}
