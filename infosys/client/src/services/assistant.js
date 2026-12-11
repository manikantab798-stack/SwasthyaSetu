import { useCallback, useEffect, useRef, useState } from 'react';
import { http } from './api.js';
import { useApp } from '../context/AppContext.jsx';
import { useSpeak } from './speech.js';
import { FAQ, FALLBACK } from '../pages/kb.js';

/** Health assistant: asks the server (real AI when configured, FAQ otherwise), shows and SPEAKS the reply. */
export function useAssistant() {
  const { lang, langInfo, requestAiConsent } = useApp();
  const [needsConsent, setNeedsConsent] = useState(false);
  const lastQ = useRef('');
  const [chat, setChat] = useState([]);
  const [busy, setBusy] = useState(false);
  const [provider, setProvider] = useState(null);
  const { speak, stop, speaking } = useSpeak(langInfo.speech);
  const hist = useRef([]);
  const lastAt = useRef({ q: '', t: 0 });

  useEffect(() => { http.get('/assistant/status').then((r) => setProvider(r.data.provider)).catch(() => setProvider('offline')); }, []);

  const ask = useCallback(async (raw) => {
    const q = String(raw || '').trim();
    if (!q) return;
    // A single spoken question can be delivered more than once by the browser; answer it only once.
    const now = Date.now();
    if (q.toLowerCase() === lastAt.current.q && now - lastAt.current.t < 6000) return;
    lastAt.current = { q: q.toLowerCase(), t: now };
    lastQ.current = q;
    setChat((c) => [...c, { who: 'me', text: q }]);
    setBusy(true);
    let answer, source = 'faq';
    try {
      const r = await http.post('/assistant/ask', { question: q, lang, history: hist.current });
      answer = r.data.answer; source = r.data.source; setNeedsConsent(!!r.data.needsConsent);
    } catch (e) {
      const m = e.response?.data?.message;
      if (e.response && e.response.status < 500 && m) { answer = m; source = 'app'; }
      else { // offline: built-in FAQ
        const low = q.toLowerCase();
        const hit = FAQ.find((f) => f.keys.some((k) => low.includes(k.toLowerCase())));
        answer = (hit ? hit.a : FALLBACK)[lang];
      }
    }
    hist.current = [...hist.current, { role: 'user', text: q }, { role: 'bot', text: answer }].slice(-8);
    setChat((c) => [...c, { who: 'bot', text: answer, source }]);
    setBusy(false);
    speak(answer);
  }, [lang, speak]);

  const enableAi = useCallback(async () => { if (await requestAiConsent()) { setNeedsConsent(false); if (lastQ.current) ask(lastQ.current); } }, [requestAiConsent, ask]);
  const say = useCallback((q, a) => { setChat((c) => [...c, { who: 'me', text: q }, { who: 'bot', text: a, source: 'app' }]); speak(a); }, [speak]);
  return { chat, busy, provider, ask, say, speak, stop, speaking, needsConsent, enableAi };
}
