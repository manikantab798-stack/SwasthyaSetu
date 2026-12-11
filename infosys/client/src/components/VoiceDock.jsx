import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mic, X, Send } from 'lucide-react';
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

  const { start, stop, listening } = useListen(langInfo.speech, handle);
  const last = a.chat.slice(-2);

  return (
    <div className="dock" lang={langInfo.code}>
      {open && (
        <div className="dockpanel" role="dialog" aria-label={t('voice')}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <strong>{t('voice')}</strong>
            <button className="btn ghost small" onClick={() => { a.stop(); setOpen(false); }} aria-label={t('close')}><X size={16} /></button>
          </div>
          {last.length === 0 && <p className="muted" style={{ margin: '.5rem 0' }}>{t('dockHelp')}</p>}
          {last.map((m, i) => <div key={i} className={`bubble ${m.who}${m.source === 'emergency' ? ' emerg' : ''}`}>{m.text}</div>)}
          {a.busy && <p className="muted">{t('thinking')}</p>}
          {a.needsConsent && <p><button className="btn small" onClick={a.enableAi}>{t('turnOnAi')}</button> <span className="muted">{t('aiNeedsConsent')}</span></p>}
          {a.speaking && <button className="btn ghost small" onClick={a.stop}>{t('stop')}</button>}
          <form className="row" style={{ marginTop: '.5rem' }} onSubmit={(e) => { e.preventDefault(); handle(typed); setTyped(''); }}>
            <input style={{ flex: 1, minWidth: 0 }} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={t('typeQ')} aria-label={t('typeQ')} />
            <button className="btn small" aria-label={t('send')}><Send size={16} /></button>
          </form>
        </div>
      )}
      <button className={`dockbtn${listening ? ' on' : ''}`} onClick={() => { setOpen(true); if (!speechSupport.stt) return; listening ? stop() : start(); }} aria-label={listening ? t('listening') : t('askVoice')} title={t('askVoice')}>
        <Mic size={26} />
      </button>
    </div>
  );
}
