import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Languages, Mic, Pill, Siren, BookOpen, Users } from 'lucide-react';
import LangSwitch from '../components/LangSwitch.jsx';
import { useApp } from '../context/AppContext.jsx';
import { parsePrescription, explain } from '../services/nlp.js';
import { LANGS } from '../i18n.js';

const line = 'Tab. Metformin 500 mg BD after food x 30 days';
const parsed = parsePrescription(line);

function Ribbon() {
  const [i, setI] = useState(0);
  useEffect(() => { const id = setInterval(() => setI((x) => (x + 1) % LANGS.length), 3200); return () => clearInterval(id); }, []);
  const l = LANGS[i];
  const text = explain(parsed, l.code).sentences[0].text;
  return (
    <div className="ribbon" aria-live="polite">
      <div className="src">{line}</div>
      <div className="out"><span className="tag">{l.name}</span><p lang={l.code} key={l.code}>{text}</p></div>
    </div>
  );
}

const ICONS = [Languages, Mic, Pill, Siren, BookOpen, Users];

export default function Landing() {
  const { t } = useApp();
  return (
    <>
      <header className="hero">
        <nav>
          <span className="brand">Swasthya Setu</span>
          <div className="row"><LangSwitch light /><Link className="btn light" to="/login">{t('login')}</Link></div>
        </nav>
        <div className="hero-grid">
          <div>
            <h1>{t('landTitle')}</h1>
            <p className="lead">{t('landLead')}</p>
            <div className="row">
              <Link className="btn light" to="/register">{t('ctaCreate')}</Link>
              <Link className="btn ghost" style={{ color: 'var(--mist)', borderColor: 'var(--mist)' }} to="/login">{t('ctaDemo')}</Link>
            </div>
          </div>
          <Ribbon />
        </div>
      </header>
      <section className="features" aria-label="Features">
        {ICONS.map((Icon, i) => (
          <div className="feature" key={i}><Icon color="#4A7FA7" aria-hidden /><h3>{t('f' + i + 't')}</h3><p>{t('f' + i + 'd')}</p></div>
        ))}
      </section>
      <section className="flow">
        <h2>{t('howTitle')}</h2>
        <ol>{[0, 1, 2, 3, 4, 5, 6].map((i) => <li key={i}>{t('flow' + i)}</li>)}</ol>
      </section>
      <footer className="foot">{t('landFoot')}</footer>
    </>
  );
}
