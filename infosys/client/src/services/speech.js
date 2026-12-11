import { useRef, useState, useCallback, useEffect } from 'react';

const hasWindow = typeof window !== 'undefined';
export const speechSupport = {
  stt: hasWindow && !!(window.SpeechRecognition || window.webkitSpeechRecognition),
  tts: hasWindow && 'speechSynthesis' in window,
};

/* ---- shared state so the microphone never listens to the app's own voice ----
 * Without this the microphone hears the spoken reply, sends it back as a new question, and the app
 * answers itself forever. Rules: (1) the microphone is stopped while anything is spoken; (2) it is
 * reopened only when the user taps it; (3) a transcript that repeats the last spoken reply is ignored. */
let ttsBusy = false;
let quietUntil = 0;
let lastSpoken = '';
const aborters = new Set();
const norm = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w.length > 1);

export function isSpeaking() { return ttsBusy || Date.now() < quietUntil; }
function abortMicrophones() { aborters.forEach((f) => f()); }
export function isEchoOfReply(transcript) {
  if (!lastSpoken) return false;
  const heard = norm(transcript); if (!heard.length) return false;
  const reply = new Set(norm(lastSpoken));
  const hits = heard.filter((w) => reply.has(w)).length;
  return hits / heard.length >= 0.6;
}

/** True if the device has a speech voice for this language (e.g. 'te-IN'). Voices load asynchronously. */
export function hasVoice(speechLang) {
  if (!speechSupport.tts) return false;
  const base = speechLang.split('-')[0].toLowerCase();
  return window.speechSynthesis.getVoices().some((v) => v.lang.toLowerCase().startsWith(base));
}

export function useSpeak(speechLang) {
  const [speaking, setSpeaking] = useState(false);
  const speak = useCallback((text) => {
    if (!speechSupport.tts) return;
    abortMicrophones();
    window.speechSynthesis.cancel();
    const clean = String(text || '');
    lastSpoken = clean;
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = speechLang;
    const voices = window.speechSynthesis.getVoices();
    const v = voices.find((x) => x.lang.toLowerCase().replace('_', '-') === speechLang.toLowerCase()) || voices.find((x) => x.lang.toLowerCase().startsWith(speechLang.split('-')[0].toLowerCase()));
    if (v) u.voice = v;
    u.rate = 0.9;
    const done = () => { ttsBusy = false; quietUntil = Date.now() + 1200; setSpeaking(false); };
    u.onend = done;
    u.onerror = done;
    ttsBusy = true;
    setSpeaking(true);
    window.speechSynthesis.speak(u);
  }, [speechLang]);
  const stop = useCallback(() => { if (speechSupport.tts) window.speechSynthesis.cancel(); ttsBusy = false; quietUntil = Date.now() + 800; setSpeaking(false); }, []);
  useEffect(() => () => { if (speechSupport.tts) window.speechSynthesis.cancel(); }, []);
  return { speak, stop, speaking };
}

/** Listens for ONE sentence each time start() is called. Never restarts by itself. */
export function useListen(speechLang, onResult) {
  const rec = useRef(null);
  const cb = useRef(onResult); cb.current = onResult;
  const [listening, setListening] = useState(false);

  const abort = useCallback(() => { try { rec.current?.abort(); } catch { /* already stopped */ } rec.current = null; setListening(false); }, []);
  useEffect(() => { aborters.add(abort); return () => { aborters.delete(abort); abort(); }; }, [abort]);

  const start = useCallback(() => {
    const R = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!R) return;
    if (window.speechSynthesis && window.speechSynthesis.speaking) window.speechSynthesis.cancel();
    ttsBusy = false; quietUntil = 0;
    abort();
    const r = new R();
    r.lang = speechLang;
    r.continuous = false;
    r.interimResults = false;
    r.maxAlternatives = 1;
    r.onresult = (e) => {
      const text = String(e.results?.[0]?.[0]?.transcript || '').trim();
      rec.current = null; setListening(false);
      if (!text || isSpeaking() || isEchoOfReply(text)) return;
      cb.current(text);
    };
    r.onend = () => { if (rec.current === r) rec.current = null; setListening(false); };
    r.onerror = () => { if (rec.current === r) rec.current = null; setListening(false); };
    rec.current = r;
    setListening(true);
    try { r.start(); } catch { setListening(false); }
  }, [speechLang, abort]);

  const stop = useCallback(() => { try { rec.current?.stop(); } catch { /* ignore */ } }, []);
  return { start, stop, listening };
}
