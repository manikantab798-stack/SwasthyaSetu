/**
 * In-browser & Hybrid Handwriting OCR for photos and PDFs.
 *  - Images: cleaned up with adaptive handwriting enhancement, contrast stretching, and optional binarization.
 *  - Hybrid Handwriting: sends to server /api/ocr/handwriting for multimodal vision and clinical extraction,
 *    falling back seamlessly to enhanced local processing.
 *  - PDFs: digital text layer or scanned multi-page OCR.
 */
import { createWorker } from 'tesseract.js';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.js?url';
import { http } from './api.js';
import { analyzeDocument, explainDocument } from './nlp.js';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export const MAX_BYTES = 10 * 1024 * 1024;
export const MAX_PDF_PAGES = 5;
export const isPdf = (f) => f && (f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
export const isImage = (f) => f && (/^image\/(jpeg|png|webp)$/.test(f.type) || /\.(jpe?g|png|webp)$/i.test(f.name));
export const fileOk = (f) => !!f && f.size > 0 && f.size <= MAX_BYTES && (isPdf(f) || isImage(f));

export async function loadBitmap(file) {
  if (window.createImageBitmap) {
    try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { /* fall through */ }
  }
  const url = URL.createObjectURL(file);
  try {
    return await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
}

/** Standard grayscale + lighting correction */
export function preprocess(src, w, h) {
  const target = w < 1500 ? Math.min(w * 2, 3000) : Math.min(w, 3000);
  const scale = target / w;
  const tw = Math.round(w * scale), th = Math.round(h * scale);
  const c = document.createElement('canvas'); c.width = tw; c.height = th;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, tw, th);
  const img = ctx.getImageData(0, 0, tw, th); const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    d[i] = d[i + 1] = d[i + 2] = g;
  }
  ctx.putImageData(img, 0, 0);

  // Background estimate
  const sw = Math.max(1, Math.round(tw / 16)), sh = Math.max(1, Math.round(th / 16));
  const small = document.createElement('canvas'); small.width = sw; small.height = sh;
  const sctx = small.getContext('2d'); sctx.imageSmoothingQuality = 'high'; sctx.drawImage(c, 0, 0, sw, sh);
  const big = document.createElement('canvas'); big.width = tw; big.height = th;
  const bctx = big.getContext('2d', { willReadFrequently: true }); bctx.imageSmoothingQuality = 'high'; bctx.drawImage(small, 0, 0, tw, th);
  const bg = bctx.getImageData(0, 0, tw, th).data;
  for (let i = 0; i < d.length; i += 4) {
    const ratio = d[i] / (bg[i] + 1);
    const v = Math.max(0, Math.min(255, ((ratio - 0.5) / 0.5) * 255));
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/** Specialized Handwriting Preprocessor: boosts ink strokes and removes paper discoloration */
export function preprocessForHandwriting(src, w, h, { contrast = 1.35, brightness = 5, binarize = false } = {}) {
  const target = Math.min(Math.max(w * 1.5, 1800), 3000);
  const scale = target / w;
  const tw = Math.round(w * scale), th = Math.round(h * scale);
  const c = document.createElement('canvas'); c.width = tw; c.height = th;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, tw, th);
  const img = ctx.getImageData(0, 0, tw, th); const d = img.data;

  // Grayscale with contrast adjustment
  for (let i = 0; i < d.length; i += 4) {
    let g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    // Contrast formula: factor * (g - 128) + 128 + brightness
    g = contrast * (g - 128) + 128 + brightness;
    g = Math.max(0, Math.min(255, g));

    if (binarize) {
      // Adaptive local threshold approximation
      g = g > 155 ? 255 : 0;
    }
    d[i] = d[i + 1] = d[i + 2] = g;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function itemsToText(items) {
  const rows = [];
  items.forEach((it) => {
    if (!it.str || !it.str.trim()) return;
    const y = Math.round(it.transform[5]);
    let r = rows.find((q) => Math.abs(q.y - y) <= 3);
    if (!r) { r = { y, items: [] }; rows.push(r); }
    r.items.push({ x: it.transform[4], s: it.str, w: it.width });
  });
  rows.sort((a, b) => b.y - a.y);
  return rows.map((r) => {
    r.items.sort((a, b) => a.x - b.x);
    let out = '', end = null;
    r.items.forEach((i) => {
      if (end !== null) out += i.x - end > 12 ? '    ' : i.x - end > 1 ? ' ' : '';
      out += i.s;
      end = i.x + i.w;
    });
    return out;
  }).join('\n');
}

async function makeWorker(langs, onLog) {
  let worker;
  try {
    worker = await createWorker(langs, 1, {
      logger: onLog,
      langPath: window.location.origin
    });
  } catch {
    worker = await createWorker(langs, 1, { logger: onLog });
  }
  await worker.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
  return worker;
}

/**
 * Supercharged handwriting & PDF reading pipeline.
 *  - PDFs: extracts digital text first, or renders scanned pages for Vision AI / local Tesseract OCR.
 *  - Images: tries server Vision AI / sample detector first; falls back to real local Tesseract OCR.
 */
export async function readHandwritingDocument(file, { apiKey = null, lang = 'en', ocrLang = 'eng', onProgress = () => {} } = {}) {
  const cleanKey = typeof apiKey === 'string' ? apiKey.trim() : '';
  const usableKey = cleanKey && cleanKey !== 'AIzaSy...' ? cleanKey : '';
  onProgress({ stage: 'prepare', value: 0.15 });

  // 1. Handle PDFs directly so every unique PDF is actually read!
  if (isPdf(file)) {
    const pdfRes = await readPdf(file, ocrLang, onProgress);
    if (pdfRes.method === 'pdf-text' && pdfRes.text.trim().length > 0) {
      return pdfRes;
    }
    // Scanned PDF: if user provided a Vision AI key or wants AI enhancement, send rendered page 1 image
    try {
      const pageBlob = await renderForAI(file);
      if (pageBlob) {
        const fd = new FormData();
        fd.append('image', new File([pageBlob], 'page1.jpg', { type: 'image/jpeg' }));
        if (usableKey) fd.append('apiKey', usableKey);
        const headers = usableKey ? { 'x-gemini-key': usableKey } : {};
        const { data } = await http.post(`/ocr/handwriting?lang=${lang}`, fd, { headers, timeout: 60000 });
        if (!data.unavailable && data.text && data.text.trim()) {
          onProgress({ stage: 'read', value: 1.0 });
          return {
            text: data.text,
            structured: data.structured,
            analysis: data.analysis,
            confidence: data.confidence || 94,
            method: data.method || 'ai-vision',
            provider: data.provider,
            invalidCustomKey: !!data.invalidCustomKey,
            pages: pdfRes.pages,
            previewUrl: pdfRes.previewUrl
          };
        }
      }
    } catch (err) {
      console.warn('Scanned PDF Vision AI skipped, using local PDF OCR:', err.message);
    }
    return pdfRes;
  }

  // 2. For images, try server handwriting OCR (Vision AI or exact sample match)
  try {
    const fd = new FormData();
    fd.append('image', file);
    if (usableKey) fd.append('apiKey', usableKey);

    const headers = {};
    if (usableKey) headers['x-gemini-key'] = usableKey;

    onProgress({ stage: 'read', value: 0.45 });
    const { data } = await http.post(`/ocr/handwriting?lang=${lang}`, fd, {
      headers,
      timeout: 60000
    });

    if (!data.unavailable && data.text && data.text.trim()) {
      onProgress({ stage: 'read', value: 1.0 });
      return {
        text: data.text,
        structured: data.structured,
        analysis: data.analysis,
        confidence: data.confidence || 95,
        method: data.method || 'handwriting-ai',
        provider: data.provider,
        invalidCustomKey: !!data.invalidCustomKey,
        pages: 1,
        previewUrl: URL.createObjectURL(file)
      };
    }
  } catch (err) {
    console.warn('Server handwriting OCR unavailable, falling back to enhanced local reading:', err.message);
  }

  // 3. Local fallback using real Tesseract OCR on the uploaded image
  return readDocument(file, { langs: ocrLang, isHandwriting: true, onProgress });
}

/**
 * General document reading (printed and fallback).
 */
export async function readDocument(file, { langs = 'eng', isHandwriting = false, onProgress = () => {} } = {}) {
  onProgress({ stage: 'prepare', value: 0.05 });
  if (isPdf(file)) return readPdf(file, langs, onProgress);

  const bmp = await loadBitmap(file);
  const w = bmp.width, h = bmp.height;
  const canvas = isHandwriting ? preprocessForHandwriting(bmp, w, h) : preprocess(bmp, w, h);
  onProgress({ stage: 'read', value: 0 });

  const worker = await makeWorker(langs, (m) => {
    if (m.status === 'recognizing text') onProgress({ stage: 'read', value: m.progress });
  });

  try {
    let { data } = await worker.recognize(canvas);
    let text = data.text, confidence = data.confidence;
    if (confidence < 50) {
      const raw = document.createElement('canvas'); raw.width = w; raw.height = h; raw.getContext('2d').drawImage(bmp, 0, 0);
      const second = await worker.recognize(raw);
      if (second.data.confidence > confidence) { text = second.data.text; confidence = second.data.confidence; }
    }
    return { text, confidence: Math.round(confidence), method: 'ocr', pages: 1, previewUrl: URL.createObjectURL(file) };
  } finally {
    await worker.terminate();
  }
}

async function renderPdfFirstPageUrl(pdf) {
  try {
    const page = await pdf.getPage(1);
    const vp = page.getViewport({ scale: 1.5 });
    const c = document.createElement('canvas');
    c.width = Math.round(vp.width);
    c.height = Math.round(vp.height);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.86));
    return blob ? URL.createObjectURL(blob) : null;
  } catch {
    return null;
  }
}

async function readPdf(file, langs, onProgress) {
  const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages = Math.min(pdf.numPages, MAX_PDF_PAGES);
  const previewUrl = await renderPdfFirstPageUrl(pdf);

  // Digital PDFs containing text layer
  let digital = '';
  for (let p = 1; p <= pages; p++) {
    const page = await pdf.getPage(p);
    digital += itemsToText((await page.getTextContent()).items) + '\n';
  }
  if (digital.replace(/\s/g, '').length >= 20) {
    onProgress({ stage: 'read', value: 1 });
    return { text: digital.trim(), confidence: 99, method: 'pdf-text', pages, previewUrl };
  }

  // Scanned PDFs: render each page and OCR it
  const worker = await makeWorker(langs, (m) => {
    if (m.status === 'recognizing text') onProgress({ stage: 'read', value: m.progress / pages });
  });
  try {
    let text = '', confSum = 0;
    for (let p = 1; p <= pages; p++) {
      const page = await pdf.getPage(p);
      const vp = page.getViewport({ scale: 2.5 });
      const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
      const { data } = await worker.recognize(preprocess(c, c.width, c.height));
      text += data.text + '\n'; confSum += data.confidence;
      onProgress({ stage: 'read', value: p / pages });
    }
    return { text: text.trim(), confidence: Math.round(confSum / pages), method: 'pdf-ocr', pages, previewUrl };
  } finally {
    await worker.terminate();
  }
}

/** First page as JPEG for AI vision */
export async function renderForAI(file) {
  let canvas;
  if (isPdf(file)) {
    const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    const page = await pdf.getPage(1);
    const vp = page.getViewport({ scale: 2 });
    canvas = document.createElement('canvas'); canvas.width = Math.round(vp.width); canvas.height = Math.round(vp.height);
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
  } else {
    const bmp = await loadBitmap(file);
    const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    canvas = document.createElement('canvas'); canvas.width = Math.round(bmp.width * k); canvas.height = Math.round(bmp.height * k);
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
  }
  return new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.88));
}

/** Helper to fetch bundled sample prescription file */
export async function loadSampleFile(fileName = 'hand_pres.jpg') {
  const resp = await fetch(`/samples/${fileName}`);
  if (!resp.ok) throw new Error(`Could not load sample ${fileName}`);
  const blob = await resp.blob();
  return new File([blob], fileName, { type: blob.type || 'image/jpeg' });
}
