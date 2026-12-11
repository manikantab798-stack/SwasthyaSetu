import { useRef, useState, useCallback, useEffect } from 'react';
import { http } from './api.js';

const hasWindow = typeof window !== 'undefined';
export const speechSupport = {
  stt: hasWindow && !!(window.SpeechRecognition || window.webkitSpeechRecognition),
  nativeTts: hasWindow && 'speechSynthesis' in window,
  tts: hasWindow && ('speechSynthesis' in window || typeof Audio !== 'undefined'),
};

// Shared coordination flags so TTS never feeds back into SpeechRecognition (prevents echo loops).
let activeRecognition = null;
let activeStopTts = null;
let ttsPlaying = false;
let lastTtsEndedAt = 0;
let lastSpokenText = '';

function stopActiveRecognition() {
  if (activeRecognition) {
    try { activeRecognition.abort(); } catch { /* ignore */ }
    activeRecognition = null;
  }
}

function stopAnyTts() {
  if (activeStopTts) {
    try { activeStopTts(); } catch { /* ignore */ }
    activeStopTts = null;
  }
  if (speechSupport.nativeTts) {
    try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
  }
  ttsPlaying = false;
}

/** True if the device has a speech voice for this language (e.g. 'te-IN'). Voices load asynchronously. */
export function hasVoice(speechLang) {
  if (!speechSupport.nativeTts || !speechLang) return false;
  const base = speechLang.split('-')[0].toLowerCase();
  return window.speechSynthesis.getVoices().some((v) => v.lang.toLowerCase().startsWith(base));
}

function findBestVoice(speechLang) {
  if (!speechSupport.nativeTts || !speechLang) return null;
  const voices = window.speechSynthesis.getVoices();
  const norm = speechLang.toLowerCase().replace('_', '-');
  const base = norm.split('-')[0];
  return (
    voices.find((x) => x.lang.toLowerCase().replace('_', '-') === norm)
    || voices.find((x) => x.lang.toLowerCase().startsWith(base))
    || null
  );
}

/** Strip UI emojis/markdown symbols and split text into sentence-aligned chunks for fast, natural TTS playback. */
function splitTtsChunks(text, firstMaxLen = 220, nextMaxLen = 480) {
  const clean = String(text || '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, ' ')
    .replace(/[*_`~#>•]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return [];
  const parts = clean.split(/(?<=[.!?।;:])\s+|[\n]+/);
  const chunks = [];
  let current = '';
  const limitForNext = () => (chunks.length === 0 ? firstMaxLen : nextMaxLen);

  const pushPart = (p) => {
    const trimmed = p.trim();
    if (!trimmed) return;
    const maxLen = limitForNext();
    if (trimmed.length <= maxLen) {
      if (!current) current = trimmed;
      else if (current.length + 1 + trimmed.length <= maxLen) current += ' ' + trimmed;
      else { chunks.push(current); current = trimmed; }
      return;
    }
    if (current) { chunks.push(current); current = ''; }
    const words = trimmed.split(/\s+/);
    let buf = '';
    for (const w of words) {
      const cap = limitForNext();
      if (w.length > cap) {
        if (buf) { chunks.push(buf); buf = ''; }
        for (let i = 0; i < w.length; i += cap) chunks.push(w.slice(i, i + cap));
      } else if (!buf) {
        buf = w;
      } else if (buf.length + 1 + w.length <= cap) {
        buf += ' ' + w;
      } else {
        chunks.push(buf);
        buf = w;
      }
    }
    if (buf) current = buf;
  };

  for (const part of parts) pushPart(part);
  if (current) chunks.push(current);
  return chunks;
}

async function fetchTtsBlobUrl(chunk, langCode, signal) {
  const baseLang = String(langCode || 'en').split('-')[0].toLowerCase();
  const { data } = await http.post(
    '/assistant/tts',
    { text: chunk, lang: baseLang },
    { responseType: 'blob', signal, timeout: 15000 }
  );
  if (!data || !data.size || (data.type && data.type.includes('json'))) {
    throw new Error('Invalid TTS audio response');
  }
  return URL.createObjectURL(data);
}

export function useSpeak(speechLang) {
  const [speaking, setSpeaking] = useState(false);
  const [failed, setFailed] = useState(false);
  const abortRef = useRef(null);
  const audioRef = useRef(null);
  const startTimerRef = useRef(null);
  const mountedRef = useRef(true);

  const cleanupPlayback = useCallback(() => {
    if (startTimerRef.current) {
      clearTimeout(startTimerRef.current);
      startTimerRef.current = null;
    }
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.src = '';
      } catch { /* ignore */ }
      audioRef.current = null;
    }
  }, []);

  const finishState = useCallback((didFail = false) => {
    ttsPlaying = false;
    lastTtsEndedAt = Date.now();
    if (mountedRef.current) {
      setSpeaking(false);
      if (didFail) setFailed(true);
    }
  }, []);

  const stop = useCallback(() => {
    cleanupPlayback();
    if (speechSupport.nativeTts) {
      try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
    }
    activeStopTts = null;
    finishState(false);
  }, [cleanupPlayback, finishState]);

  const playNativeTts = useCallback((text, langCode) => {
    const voice = findBestVoice(langCode);
    if (!speechSupport.nativeTts || !voice) {
      finishState(true);
      return;
    }

    const u = new SpeechSynthesisUtterance(text);
    u.lang = langCode;
    u.voice = voice;
    u.rate = 0.94;

    let started = false;
    let settled = false;

    activeStopTts = () => {
      settled = true;
      cleanupPlayback();
      finishState(false);
    };

    ttsPlaying = true;
    if (mountedRef.current) setSpeaking(true);

    u.onstart = () => {
      started = true;
      if (startTimerRef.current) {
        clearTimeout(startTimerRef.current);
        startTimerRef.current = null;
      }
    };

    u.onend = () => {
      if (settled) return;
      settled = true;
      if (startTimerRef.current) {
        clearTimeout(startTimerRef.current);
        startTimerRef.current = null;
      }
      activeStopTts = null;
      finishState(false);
    };

    u.onerror = (ev) => {
      if (settled) return;
      settled = true;
      if (startTimerRef.current) {
        clearTimeout(startTimerRef.current);
        startTimerRef.current = null;
      }
      const canceled = ev?.error === 'interrupted' || ev?.error === 'canceled';
      activeStopTts = null;
      finishState(!canceled);
    };

    startTimerRef.current = setTimeout(() => {
      startTimerRef.current = null;
      if (!started && !settled) {
        settled = true;
        try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
        activeStopTts = null;
        finishState(true);
      }
    }, 900);

    window.speechSynthesis.speak(u);
  }, [cleanupPlayback, finishState]);

  const playServerTts = useCallback(async (text, langCode, preCreatedAudio = null) => {
    if (typeof Audio === 'undefined') {
      playNativeTts(text, langCode);
      return;
    }
    const chunks = splitTtsChunks(text);
    if (!chunks.length) {
      finishState(false);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    const audio = preCreatedAudio || new Audio();
    audioRef.current = audio;

    activeStopTts = () => {
      cleanupPlayback();
      finishState(false);
    };

    ttsPlaying = true;
    if (mountedRef.current) {
      setSpeaking(true);
      setFailed(false);
    }

    let nextUrlPromise = fetchTtsBlobUrl(chunks[0], langCode, controller.signal);
    let playedAny = false;

    try {
      for (let i = 0; i < chunks.length; i += 1) {
        if (controller.signal.aborted) return;
        const url = await nextUrlPromise;
        if (controller.signal.aborted) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        if (i + 1 < chunks.length) {
          nextUrlPromise = fetchTtsBlobUrl(chunks[i + 1], langCode, controller.signal);
        }

        await new Promise((resolve, reject) => {
          const cleanupHandlers = () => {
            audio.onended = null;
            audio.onerror = null;
            URL.revokeObjectURL(url);
          };

          audio.onended = () => { cleanupHandlers(); resolve(); };
          audio.onerror = () => { cleanupHandlers(); reject(new Error('Audio playback failed')); };
          controller.signal.addEventListener('abort', () => {
            try { audio.pause(); } catch { /* ignore */ }
            cleanupHandlers();
            resolve();
          }, { once: true });

          audio.src = url;
          audio.playbackRate = 1.0;
          audio.play().catch((err) => {
            cleanupHandlers();
            reject(err);
          });
        });
        playedAny = true;
      }
      if (!controller.signal.aborted) {
        if (audioRef.current === audio) audioRef.current = null;
        activeStopTts = null;
        finishState(false);
      }
    } catch {
      if (!controller.signal.aborted) {
        if (audioRef.current === audio) audioRef.current = null;
        activeStopTts = null;
        // Fall back to browser speechSynthesis only when server audio is unreachable before playback starts
        if (!playedAny && speechSupport.nativeTts && findBestVoice(langCode)) {
          playNativeTts(text, langCode);
          return;
        }
        finishState(true);
      }
    }
  }, [cleanupPlayback, finishState, playNativeTts]);

  const speak = useCallback((text) => {
    if (!speechSupport.tts || !text) return;
    // Always stop microphone recognition and any active TTS before speaking to prevent loops/overlap
    stopActiveRecognition();
    stopAnyTts();
    cleanupPlayback();

    lastSpokenText = String(text).toLowerCase().trim();
    if (mountedRef.current) setFailed(false);

    // Create Audio synchronously within the user gesture so server TTS playback is never autoplay-blocked
    const gestureAudio = typeof Audio !== 'undefined' ? new Audio() : null;
    if (gestureAudio) {
      playServerTts(text, speechLang, gestureAudio);
      return;
    }

    playNativeTts(text, speechLang);
  }, [speechLang, cleanupPlayback, playServerTts, playNativeTts]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cleanupPlayback();
      if (speechSupport.nativeTts) {
        try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
      }
      ttsPlaying = false;
    };
  }, [cleanupPlayback]);

  return { speak, stop, speaking, failed };
}

export function useListen(speechLang, onResult) {
  const rec = useRef(null);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState(null);

  const clearError = useCallback(() => setError(null), []);

  const beginSession = useCallback((targetLang, canFallback) => {
    const R = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!R) {
      setError('unsupported');
      return;
    }

    // Cancel any ongoing TTS and previous mic session before listening
    stopAnyTts();
    stopActiveRecognition();
    // Explicit user mic tap should never be silenced by a previous TTS end timestamp
    lastTtsEndedAt = 0;

    const r = new R();
    r.lang = targetLang || 'en-IN';
    r.continuous = false;
    r.interimResults = true;
    r.maxAlternatives = 1;

    let finalParts = '';
    let latestInterim = '';
    let submitted = false;
    let retrying = false;

    const submitTranscript = (raw) => {
      if (submitted) return;
      const transcript = String(raw || '').trim();
      if (!transcript) return;

      // Only suppress if TTS is actively playing or transcript is a long verbatim echo of the bot's reply
      if (ttsPlaying || (lastTtsEndedAt && Date.now() - lastTtsEndedAt < 350)) return;
      const low = transcript.toLowerCase();
      if (low.length > 18 && lastSpokenText && lastSpokenText.includes(low)) return;

      submitted = true;
      setInterim('');
      onResultRef.current?.(transcript);
    };

    r.onresult = (e) => {
      let interimBuf = '';
      let finalBuf = '';
      for (let i = 0; i < e.results.length; i += 1) {
        const res = e.results[i];
        const piece = (res?.[0]?.transcript || '').trim();
        if (!piece) continue;
        if (res.isFinal) {
          finalBuf = finalBuf ? `${finalBuf} ${piece}` : piece;
        } else {
          interimBuf = interimBuf ? `${interimBuf} ${piece}` : piece;
        }
      }
      if (finalBuf) finalParts = finalBuf;
      latestInterim = interimBuf;
      const liveText = [finalParts, latestInterim].filter(Boolean).join(' ').trim();
      setInterim(liveText);

      if (finalParts && !interimBuf) {
        try { r.stop(); } catch { /* ignore */ }
        setListening(false);
        if (activeRecognition === r) activeRecognition = null;
        submitTranscript(finalParts);
      }
    };

    r.onend = () => {
      if (retrying) return;
      setListening(false);
      if (activeRecognition === r) activeRecognition = null;
      const best = (finalParts || latestInterim).trim();
      setInterim('');
      if (best && !submitted) {
        submitTranscript(best);
      }
    };

    r.onerror = (ev) => {
      const code = ev?.error || 'unknown';
      if (code === 'aborted') {
        setListening(false);
        setInterim('');
        if (activeRecognition === r) activeRecognition = null;
        return;
      }
      // Fallback from en-IN -> en-US (or regional -> base tag) if browser lacks that locale pack
      if (canFallback && (code === 'language-not-supported' || code === 'service-not-allowed')) {
        const base = String(targetLang || 'en').split('-')[0].toLowerCase();
        const fallbackLang = base === 'en' ? 'en-US' : base;
        if (fallbackLang && fallbackLang.toLowerCase() !== String(targetLang || '').toLowerCase()) {
          retrying = true;
          try { r.abort(); } catch { /* ignore */ }
          beginSession(fallbackLang, false);
          return;
        }
      }
      setListening(false);
      setInterim('');
      setError(code);
      if (activeRecognition === r) activeRecognition = null;
    };

    rec.current = r;
    activeRecognition = r;
    setError(null);
    setInterim('');
    setListening(true);
    try {
      r.start();
    } catch {
      setListening(false);
      setInterim('');
      setError('start-failed');
      activeRecognition = null;
    }
  }, []);

  const start = useCallback(() => {
    beginSession(speechLang, true);
  }, [beginSession, speechLang]);

  const stop = useCallback(() => {
    if (rec.current) {
      try { rec.current.stop(); } catch { /* ignore */ }
    }
    setListening(false);
  }, []);

  useEffect(() => () => {
    if (rec.current) {
      try { rec.current.abort(); } catch { /* ignore */ }
    }
  }, []);

  return { start, stop, listening, interim, error, clearError };
}
