import { useEffect, useState } from 'react';
import { Volume2, Square } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { useSpeak, speechSupport, hasVoice } from '../services/speech.js';

export default function ListenButton({ text, langCode }) {
  const { t, langInfo } = useApp();
  const code = langCode || langInfo.speech;
  const { speak, stop, speaking } = useSpeak(code);
  const [voiceOk, setVoiceOk] = useState(true);
  useEffect(() => {
    if (!speechSupport.tts) return undefined;
    const check = () => setVoiceOk(hasVoice(code));
    check();
    window.speechSynthesis.addEventListener('voiceschanged', check);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', check);
  }, [code]);
  if (!speechSupport.tts) return null;
  return (
    <div>
      <button className="btn ghost" onClick={() => (speaking ? stop() : speak(text))} aria-label={speaking ? t('stop') : t('listen')}>
        {speaking ? <Square size={18} /> : <Volume2 size={18} />} {speaking ? t('stop') : t('listen')}
      </button>
      {!voiceOk && <p className="muted" style={{ fontSize: '.85rem', marginTop: '.4rem' }}>{t('noVoice')}</p>}
    </div>
  );
}
