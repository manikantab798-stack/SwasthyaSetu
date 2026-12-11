import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mic, X, Send, Volume2, Sparkles, Square } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { useListen, speechSupport } from '../services/speech.js';
import { useAssistant } from '../services/assistant.js';

const READ_WORDS = ['read this page', 'read the page', 'read page', 'इस पेज', 'पेज पढ़', 'ఈ పేజీ', 'పేజీ చదవ', 'இந்தப் பக்கம்', 'பக்கத்தைப் படி'];

/** Floating microphone on every page: ask a health question, or say a command such as "open medicines". */
export default function VoiceDock({ items }) {
  const { t, langInfo } = useApp();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const a = useAssistant();

  const handle = useCallback((raw) => {
    const q = String(raw || '').trim();
    if (!q) return;
    setOpen(true);
    const low = q.toLowerCase();
    if (READ_WORDS.some((w) => low.includes(w))) {
      const page = (document.querySelector('.content')?.innerText || '').replace(/\s+/g, ' ').slice(0, 2500);
      return a.say(q, page || t('nothingToRead'));
    }
    const hit = items.find((i) => i.words.some((w) => low.includes(w.toLowerCase())));
    if (hit) { a.say(q, t('opening', { page: hit.label })); return nav(hit.to); }
    a.ask(q);
  }, [items, a, nav, t]);

  const { start, stop, listening, interim, error, clearError } = useListen(langInfo.speech, handle);
  const last = a.chat.slice(-6);

  return (
    <div className="dock" lang={langInfo.code}>
      {open && (
        <div className="dockpanel" role="dialog" aria-label={t('voice')}>
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: '.5rem', paddingBottom: '.5rem', borderBottom: '1px solid var(--line)' }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: '.4rem', color: 'var(--primary-dark)' }}>
              <Sparkles size={16} color="var(--primary)" /> {t('voice')}
            </strong>
            <div className="row" style={{ gap: '.3rem' }}>
              <button className="btn ghost small" onClick={() => { setOpen(false); nav('/app/voice'); }}>
                {t('open')}
              </button>
              <button className="btn ghost small" onClick={() => { a.stop(); setOpen(false); }} aria-label={t('close')}>
                <X size={16} />
              </button>
            </div>
          </div>
          {last.length === 0 && (
            <div style={{ margin: '.4rem 0 .6rem' }}>
              <p className="muted" style={{ margin: '0 0 .5rem', fontSize: '.9rem' }}>{t('dockHelp')}</p>
              <div className="row" style={{ gap: '.35rem' }}>
                <button type="button" className="btn ghost small" onClick={() => handle('read this page')}>
                  <Volume2 size={14} /> {t('listen')}
                </button>
              </div>
            </div>
          )}
          <div style={{ maxHeight: '240px', overflowY: 'auto' }}>
            {last.map((m, i) => (
              <div key={m.id || i} className={`bubble ${m.who}${m.source === 'emergency' ? ' emerg' : ''}`}>
                {m.text}
              </div>
            ))}
          </div>
          {a.busy && <p className="muted" style={{ fontSize: '.9rem' }}>{t('thinking')}</p>}
          {listening && (
            <p className="muted" style={{ fontSize: '.86rem', color: 'var(--primary-dark)', fontWeight: 700, margin: '.35rem 0' }}>
              {interim ? t('hearingNow', { q: interim }) : t('listening')}
            </p>
          )}
          {error && (
            <p className="err" style={{ fontSize: '.84rem', margin: '.3rem 0' }}>
              {error === 'not-allowed' || error === 'service-not-allowed' ? t('micErr_not_allowed')
                : error === 'no-speech' ? t('micErr_no_speech')
                  : t('micErr_generic')}
            </p>
          )}
          {a.suggestions?.length > 0 && !a.busy && (
            <div className="row" style={{ gap: '.3rem', flexWrap: 'wrap', marginTop: '.45rem' }}>
              {a.suggestions.slice(0, 2).map((s, idx) => (
                <button key={idx} type="button" className="btn ghost small" style={{ fontSize: '.76rem', padding: '.25rem .55rem' }} onClick={() => handle(s)}>
                  {s}
                </button>
              ))}
            </div>
          )}
          {a.needsConsent && (
            <p style={{ fontSize: '.88rem', marginTop: '.45rem' }}>
              <button className="btn small" onClick={a.enableAi}>{t('turnOnAi')}</button>{' '}
              <span className="muted">{t('aiNeedsConsent')}</span>
            </p>
          )}
          {a.speaking && <button className="btn ghost small" style={{ marginTop: '.4rem' }} onClick={a.stop}>{t('stop')}</button>}
          <form className="row" style={{ marginTop: '.6rem', gap: '.4rem' }} onSubmit={(e) => { e.preventDefault(); clearError(); handle(typed); setTyped(''); }}>
            <input
              style={{ flex: 1, minWidth: 0, minHeight: '40px', padding: '.45rem .7rem' }}
              value={listening && interim ? interim : typed}
              onChange={(e) => { if (!listening) setTyped(e.target.value); }}
              placeholder={t('typeQ')}
              aria-label={t('typeQ')}
            />
            <button className="btn small" aria-label={t('send')}><Send size={16} /></button>
          </form>
        </div>
      )}
      <button
        className={`dockbtn${listening ? ' on' : ''}`}
        onClick={() => { setOpen(true); clearError(); if (!speechSupport.stt) return; listening ? stop() : start(); }}
        aria-label={listening ? t('listening') : t('askVoice')}
        title={t('askVoice')}
      >
        {listening ? <Square size={22} /> : <Mic size={25} />}
      </button>
    </div>
  );
}
