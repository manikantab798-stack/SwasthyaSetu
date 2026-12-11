import { LANGS } from '../i18n.js';
import { useApp } from '../context/AppContext.jsx';

export default function LangSwitch({ light }) {
  const { lang, setLang } = useApp();
  return (
    <div className={`langswitch${light ? ' light' : ''}`} role="group" aria-label="Language">
      {LANGS.map((l) => (
        <button key={l.code} className={l.code === lang ? 'on' : ''} onClick={() => setLang(l.code)} aria-pressed={l.code === lang} lang={l.code}>{l.native}</button>
      ))}
    </div>
  );
}
