import { useEffect } from 'react';
import { Volume2, Square } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { useSpeak, speechSupport } from '../services/speech.js';

export default function ListenButton({ text, langCode }) {
  const { t, langInfo } = useApp();
  const code = langCode || langInfo.speech;
  const { speak, stop, speaking, failed } = useSpeak(code);

  useEffect(() => {
    if (!speechSupport.nativeTts) return undefined;
    const warm = () => window.speechSynthesis.getVoices();
    warm();
    window.speechSynthesis.addEventListener('voiceschanged', warm);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', warm);
  }, [code]);

  if (!speechSupport.tts) return null;
  return (
    <div>
      <button className="btn ghost" onClick={() => (speaking ? stop() : speak(text))} aria-label={speaking ? t('stop') : t('listen')}>
        {speaking ? <Square size={18} /> : <Volume2 size={18} />} {speaking ? t('stop') : t('listen')}
      </button>
      {failed && <p className="muted" style={{ fontSize: '.85rem', marginTop: '.4rem' }}>{t('noVoice')}</p>}
    </div>
  );
}
