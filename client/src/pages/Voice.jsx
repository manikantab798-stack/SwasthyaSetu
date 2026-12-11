import { Mic, Send, Volume2, Square, Sparkles, Trash2, History, AlertCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { useListen, speechSupport } from '../services/speech.js';
import { useAssistant } from '../services/assistant.js';

function micErrorText(code, t) {
  if (!code) return '';
  if (code === 'not-allowed' || code === 'service-not-allowed') return t('micErr_not_allowed');
  if (code === 'audio-capture') return t('micErr_audio_capture');
  if (code === 'no-speech') return t('micErr_no_speech');
  if (code === 'network') return t('micErr_network');
  return t('micErr_generic');
}

export default function Voice() {
  const { t, lang, langInfo } = useApp();
  const a = useAssistant();
  const [typed, setTyped] = useState('');
  const [activeIdx, setActiveIdx] = useState(null);
  const { start, stop, listening, interim, error, clearError } = useListen(langInfo.speech, (transcript) => {
    setTyped('');
    a.ask(transcript);
  });
  const ai = a.provider && a.provider !== 'none' && a.provider !== 'offline';
  const chatEndRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [a.chat.length, a.busy]);

  useEffect(() => {
    if (!a.speaking) setActiveIdx(null);
  }, [a.speaking]);

  const submitTyped = (e) => {
    e.preventDefault();
    clearError();
    if (!typed.trim()) return;
    a.ask(typed);
    setTyped('');
  };

  const toggleMic = () => {
    clearError();
    if (listening) stop();
    else start();
  };

  return (
    <div className="voice-page">
      <div className="pagehead" style={{ marginBottom: '.85rem' }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: '.75rem' }}>
          <div>
            <h1>{t('voice')}</h1>
            <p className="muted">{t('voiceSub')}</p>
          </div>
          <div className="row" style={{ gap: '.45rem' }}>
            <span className={`chip ${ai ? 'ok' : 'mid'}`}>
              <Sparkles size={13} />
              {ai ? t('aiOn', { p: a.provider === 'gemini' ? 'Gemini' : 'Claude' }) : a.provider === null ? t('thinking') : t('aiOff')}
            </span>
            <span className="chip">{t('speakingIn', { l: langInfo.native })}</span>
            {a.chat.length > 0 && (
              <>
                <span className="chip ok">
                  <History size={13} /> {t('voiceHistorySaved')} ({a.chat.length})
                </span>
                <button type="button" className="btn ghost small" onClick={a.clear} aria-label={t('clear')}>
                  <Trash2 size={14} /> {t('clear')}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="voice-thread" aria-live="polite">
        {a.loadingHistory && a.chat.length === 0 && (
          <p className="muted" style={{ textAlign: 'center', margin: 'auto 0' }}>{t('wait')}</p>
        )}
        {!a.loadingHistory && a.chat.length === 0 && !a.busy && (
          <div className="panel" style={{ textAlign: 'center', margin: 'auto 0', padding: '1.75rem 1.25rem' }}>
            <p className="muted" style={{ margin: '0 auto', fontSize: '1rem' }}>{t('dockHelp')}</p>
          </div>
        )}
        {a.chat.map((m, i) => {
          const isThisSpeaking = a.speaking && (activeIdx === i || (activeIdx === null && i === a.chat.length - 1));
          return (
            <div key={m.id || i} lang={m.lang || lang} className={`bubble ${m.who}${m.source === 'emergency' ? ' emerg' : ''}`}>
              <div>{m.text}</div>
              {m.who === 'bot' && (
                <div className="row" style={{ marginTop: '.5rem', gap: '.4rem', justifyContent: 'space-between', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="btn ghost small"
                    onClick={() => {
                      if (isThisSpeaking) {
                        a.stop();
                        setActiveIdx(null);
                      } else {
                        setActiveIdx(i);
                        a.speak(m.text);
                      }
                    }}
                  >
                    {isThisSpeaking ? <Square size={14} /> : <Volume2 size={14} />}
                    {isThisSpeaking ? t('stop') : t('listen')}
                  </button>
                  {m.createdAt && (
                    <span className="muted" style={{ fontSize: '.74rem' }}>
                      {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
        {a.busy && <p className="muted">{t('thinking')}</p>}
        <div ref={chatEndRef} />
      </div>

      {a.suggestions?.length > 0 && !a.busy && (
        <div className="panel" style={{ padding: '.65rem .85rem', marginBottom: 0 }}>
          <div className="muted" style={{ fontSize: '.78rem', fontWeight: 700, marginBottom: '.4rem' }}>
            {t('suggestedFollowUps')}
          </div>
          <div className="row" style={{ gap: '.4rem', flexWrap: 'wrap' }}>
            {a.suggestions.map((s, idx) => (
              <button
                key={idx}
                type="button"
                className="btn ghost small"
                style={{ fontSize: '.84rem', borderRadius: '999px' }}
                onClick={() => a.ask(s)}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {a.needsConsent && (
        <div className="panel warm" style={{ padding: '.75rem 1rem', marginBottom: 0 }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: '.6rem' }}>
            <span className="muted" style={{ fontSize: '.9rem' }}>{t('aiNeedsConsent')}</span>
            <button type="button" className="btn small" onClick={a.enableAi}>{t('turnOnAi')}</button>
          </div>
        </div>
      )}

      <div className="panel tint voice-bottom" style={{ textAlign: 'center' }}>
        {speechSupport.stt ? (
          <button
            type="button"
            className={`bigmic${listening ? ' on' : ''}`}
            onClick={toggleMic}
            aria-label={listening ? t('listening') : t('askVoice')}
          >
            {listening ? <Square size={32} /> : <Mic size={36} />}
          </button>
        ) : (
          <p className="err">{t('noMic')}</p>
        )}

        <p aria-live="polite" style={{ fontWeight: 700, color: 'var(--primary-dark)', margin: '.2rem 0 .45rem' }}>
          {listening ? (interim ? t('hearingNow', { q: interim }) : t('listening')) : t('askVoice')}
        </p>

        {error && (
          <p className="err" role="alert" style={{ margin: '0 auto .6rem', fontSize: '.88rem', display: 'inline-flex', alignItems: 'center', gap: '.35rem' }}>
            <AlertCircle size={15} /> {micErrorText(error, t)}
          </p>
        )}

        <form className="row" onSubmit={submitTyped} style={{ maxWidth: 680, margin: '0 auto' }}>
          <input
            style={{ flex: 1, minWidth: 180 }}
            value={listening && interim ? interim : typed}
            onChange={(e) => { if (!listening) setTyped(e.target.value); }}
            aria-label={t('typeQ')}
            placeholder={t('typeQ')}
          />
          <button className="btn" aria-label={t('send')}><Send size={18} /> {t('send')}</button>
        </form>

        <p className="muted" style={{ fontSize: '.82rem', margin: '.7rem auto 0' }}>{t('botDisclaimer')}</p>
      </div>
    </div>
  );
}
