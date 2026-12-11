import { Mic, Send, Volume2 } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { useListen, speechSupport } from '../services/speech.js';
import { useAssistant } from '../services/assistant.js';

export default function Voice() {
  const { t, lang, langInfo } = useApp();
  const a = useAssistant();
  const [typed, setTyped] = useState('');
  const { start, stop, listening } = useListen(langInfo.speech, a.ask);
  const ai = ['openai', 'gemini', 'claude'].includes(a.provider);
  const pname = { openai: 'OpenAI', gemini: 'Gemini', claude: 'Claude' }[a.provider];

  return (
    <>
      <div className="pagehead"><h1>{t('voice')}</h1><p className="muted">{t('voiceSub')}</p></div>
      <div className="panel">
        <p><span className={`chip ${ai ? 'ok' : 'mid'}`}>{ai ? t('aiOn', { p: pname }) : a.provider === null ? t('thinking') : t('aiOff')}</span></p>
        {speechSupport.stt
          ? <button className={`bigmic${listening ? ' on' : ''}`} onClick={listening ? stop : start} aria-label={listening ? t('listening') : t('askVoice')}><Mic size={48} /></button>
          : <p className="err">{t('noMic')}</p>}
        <p aria-live="polite">{listening ? t('listening') : t('speakingIn', { l: langInfo.native })}</p>
        <form className="row" onSubmit={(e) => { e.preventDefault(); a.ask(typed); setTyped(''); }}>
          <input style={{ flex: 1, minWidth: 200 }} value={typed} onChange={(e) => setTyped(e.target.value)} aria-label={t('typeQ')} placeholder={t('typeQ')} />
          <button className="btn" aria-label={t('send')}><Send size={18} /></button>
        </form>
      </div>
      <div style={{ marginTop: '1rem' }} aria-live="polite">
        {a.chat.map((m, i) => (
          <div key={i} lang={lang} className={`bubble ${m.who}${m.source === 'emergency' ? ' emerg' : ''}`}>
            {m.text}
            {m.who === 'bot' && <div><button className="btn ghost small" style={{ marginTop: '.4rem' }} onClick={() => a.speak(m.text)}><Volume2 size={14} /> {t('listen')}</button></div>}
          </div>
        ))}
        {a.busy && <p className="muted">{t('thinking')}</p>}
        {a.needsConsent && <p><button className="btn small" onClick={a.enableAi}>{t('turnOnAi')}</button> <span className="muted">{t('aiNeedsConsent')}</span></p>}
      </div>
      <p className="muted" style={{ fontSize: '.85rem' }}>{t('botDisclaimer')}</p>
    </>
  );
}
