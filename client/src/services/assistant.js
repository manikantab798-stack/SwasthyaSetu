import { useCallback, useEffect, useRef, useState } from 'react';
import { http } from './api.js';
import { useApp } from '../context/AppContext.jsx';
import { useSpeak } from './speech.js';
import { FALLBACK, DEFAULT_SUGGESTIONS, matchContextualFaq } from '../pages/kb.js';

export function matchLocalFaq(question, lang = 'en', history = [], lastTopic = null) {
  const res = matchContextualFaq(question, lang, history, lastTopic);
  return res ? res.answer : null;
}

// Shared store per user so Voice page and floating VoiceDock share the exact same history
const stores = new Map();
const listeners = new Set();

function getStoreKey(userId) {
  return userId || 'guest';
}

function cacheKey(userId) {
  return `rh_voice_chat_${getStoreKey(userId)}`;
}

function readCache(userId) {
  try {
    const raw = localStorage.getItem(cacheKey(userId));
    const parsed = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed)) return parsed;
  } catch { /* ignore */ }
  return [];
}

function writeCache(userId, chat) {
  try {
    localStorage.setItem(cacheKey(userId), JSON.stringify(chat.slice(-50)));
  } catch { /* ignore */ }
}

function getStore(userId) {
  const key = getStoreKey(userId);
  if (!stores.has(key)) {
    const cached = readCache(userId);
    const lastTopic = [...cached].reverse().find((m) => m.topic && m.topic !== 'greeting')?.topic || null;
    stores.set(key, {
      chat: cached,
      topic: lastTopic,
      hydrated: false,
      hydrating: false,
    });
  }
  return stores.get(key);
}

function notifyStore(userId) {
  const key = getStoreKey(userId);
  for (const fn of listeners) fn(key);
}

/** Health assistant: asks the server (real AI when configured, context-aware FAQ otherwise), persists history, shows and SPEAKS the reply. */
export function useAssistant() {
  const { user, lang, langInfo, requestAiConsent } = useApp();
  const userId = user?.id || null;
  const storeKey = getStoreKey(userId);
  const store = getStore(userId);

  const [chat, setChatState] = useState(store.chat);
  const [topic, setTopicState] = useState(store.topic);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [needsConsent, setNeedsConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [provider, setProvider] = useState(null);

  const lastQ = useRef('');
  const lastReply = useRef('');
  const busyRef = useRef(false);
  const { speak, stop, speaking } = useSpeak(langInfo.speech);

  // Subscribe to shared store updates across Voice page and VoiceDock
  useEffect(() => {
    const s = getStore(userId);
    setChatState(s.chat);
    setTopicState(s.topic);
    const lastBot = [...s.chat].reverse().find((m) => m.who === 'bot');
    lastReply.current = String(lastBot?.text || '').toLowerCase().trim();

    const listener = (changedKey) => {
      if (changedKey !== storeKey) return;
      const cur = getStore(userId);
      setChatState(cur.chat);
      setTopicState(cur.topic);
    };
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, [userId, storeKey]);

  // Hydrate persisted conversation history from MongoDB when logged in
  useEffect(() => {
    http.get('/assistant/status').then((r) => setProvider(r.data.provider)).catch(() => setProvider('offline'));
    if (!userId) return;
    const s = getStore(userId);
    if (s.hydrated || s.hydrating) return;
    s.hydrating = true;
    setLoadingHistory(true);
    http.get('/assistant/history')
      .then(({ data }) => {
        const msgs = Array.isArray(data?.messages) ? data.messages : [];
        if (msgs.length > 0 || s.chat.length === 0) {
          s.chat = msgs;
          s.topic = data?.topic || null;
          writeCache(userId, msgs);
          notifyStore(userId);
        }
        s.hydrated = true;
      })
      .catch(() => { /* keep cached history when offline */ })
      .finally(() => {
        s.hydrating = false;
        setLoadingHistory(false);
      });
  }, [userId]);

  const appendMessages = useCallback((items, nextTopic) => {
    const s = getStore(userId);
    s.chat = [...s.chat, ...items].slice(-50);
    if (nextTopic !== undefined) s.topic = nextTopic;
    writeCache(userId, s.chat);
    notifyStore(userId);
  }, [userId]);

  const ask = useCallback(async (raw) => {
    const q = String(raw || '').trim();
    if (!q || busyRef.current) return;

    // Anti-loop guard: ignore if transcript echoes the bot's own previous reply or fallback
    const qLow = q.toLowerCase();
    const fbLow = (FALLBACK[lang] || FALLBACK.en).toLowerCase();
    if (
      (lastReply.current && (qLow === lastReply.current || (qLow.length > 18 && lastReply.current.includes(qLow)))) ||
      (qLow.length > 18 && fbLow.includes(qLow))
    ) {
      return;
    }

    busyRef.current = true;
    lastQ.current = q;
    const s = getStore(userId);
    const historyPayload = s.chat.slice(-10).map((m) => ({
      role: m.who === 'me' ? 'user' : 'bot',
      text: m.text,
      topic: m.topic || null,
    }));
    const activeTopic = s.topic;

    appendMessages([{ who: 'me', text: q, createdAt: new Date().toISOString() }]);
    setBusy(true);

    let answer;
    let source = 'faq';
    let nextTopic = activeTopic;
    let suggestions = DEFAULT_SUGGESTIONS[lang] || DEFAULT_SUGGESTIONS.en;
    const userKey = localStorage.getItem('user_gemini_key') || '';
    const headers = userKey ? { 'x-gemini-key': userKey } : {};

    try {
      const r = await http.post('/assistant/ask', { question: q, lang, history: historyPayload }, { headers });
      answer = r.data.answer;
      source = r.data.source;
      nextTopic = r.data.topic || nextTopic;
      if (Array.isArray(r.data.suggestions) && r.data.suggestions.length) {
        suggestions = r.data.suggestions;
      }
      setNeedsConsent(!!r.data.needsConsent);
    } catch (e) {
      const m = e.response?.data?.message;
      if (e.response && e.response.status < 500 && m) {
        answer = m;
        source = 'app';
      } else {
        const localMatch = matchContextualFaq(q, lang, historyPayload, activeTopic);
        if (localMatch) {
          answer = localMatch.answer;
          nextTopic = localMatch.topic || nextTopic;
          suggestions = localMatch.suggestions || suggestions;
          source = 'faq';
        } else {
          answer = FALLBACK[lang] || FALLBACK.en;
          source = 'fallback';
        }
      }
    }

    lastReply.current = String(answer || '').toLowerCase().trim();
    appendMessages([{ who: 'bot', text: answer, source, topic: nextTopic, suggestions, createdAt: new Date().toISOString() }], nextTopic);
    setBusy(false);
    busyRef.current = false;
    speak(answer);
  }, [lang, speak, userId, appendMessages]);

  const enableAi = useCallback(async () => {
    if (await requestAiConsent()) {
      setNeedsConsent(false);
      if (lastQ.current) ask(lastQ.current);
    }
  }, [requestAiConsent, ask]);

  const say = useCallback((q, a) => {
    lastReply.current = String(a || '').toLowerCase().trim();
    appendMessages([
      { who: 'me', text: q, createdAt: new Date().toISOString() },
      { who: 'bot', text: a, source: 'app', createdAt: new Date().toISOString() },
    ]);
    speak(a);
  }, [speak, appendMessages]);

  const clear = useCallback(async () => {
    stop();
    lastReply.current = '';
    const s = getStore(userId);
    s.chat = [];
    s.topic = null;
    writeCache(userId, []);
    notifyStore(userId);
    if (userId) {
      http.delete('/assistant/history').catch(() => {});
    }
  }, [stop, userId]);

  const lastBotWithSuggestions = [...chat].reverse().find((m) => m.who === 'bot' && Array.isArray(m.suggestions) && m.suggestions.length > 0);
  const suggestions = chat.length === 0
    ? (DEFAULT_SUGGESTIONS[lang] || DEFAULT_SUGGESTIONS.en)
    : (lastBotWithSuggestions?.suggestions || DEFAULT_SUGGESTIONS[lang] || DEFAULT_SUGGESTIONS.en);

  return {
    chat,
    busy,
    loadingHistory,
    provider,
    topic,
    suggestions,
    ask,
    say,
    speak,
    stop,
    speaking,
    needsConsent,
    enableAi,
    clear,
  };
}
