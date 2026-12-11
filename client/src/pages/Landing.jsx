import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Languages, Mic, Pill, Siren, BookOpen, Users, CheckCircle2,
  Send, Activity, Bot, ShieldCheck, Sparkles, ArrowRight, Sun, Moon, Utensils, Volume2, Download
} from 'lucide-react';
import LangSwitch from '../components/LangSwitch.jsx';
import BrandLogo from '../components/BrandLogo.jsx';
import { useApp } from '../context/AppContext.jsx';
import { parsePrescription, explain } from '../services/nlp.js';
import { matchLocalFaq } from '../services/assistant.js';
import { FALLBACK } from './kb.js';
import { LANGS } from '../i18n.js';
import { useSpeak, speechSupport } from '../services/speech.js';
import { usePwaStatus } from '../services/pwa.js';

const line = 'Tab. Metformin 500 mg BD after food x 30 days';
const parsed = parsePrescription(line);

function Ribbon({ t }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((x) => (x + 1) % LANGS.length), 3200);
    return () => clearInterval(id);
  }, []);
  const l = LANGS[i];
  const text = explain(parsed, l.code).sentences[0].text;
  return (
    <div className="ribbon" aria-live="polite">
      <div className="src">Rx · {line}</div>
      <div className="out">
        <span className="tag">{l.native} ({l.name})</span>
        <p lang={l.code} key={l.code}>{text}</p>
        <div className="row" style={{ gap: '.4rem' }}>
          <span className="chip" style={{ background: 'rgba(255,255,255,0.14)', color: '#FFFFFF', fontSize: '.74rem' }}>
            <Sun size={12} /> {t('todMorning')}
          </span>
          <span className="chip" style={{ background: 'rgba(255,255,255,0.14)', color: '#FFFFFF', fontSize: '.74rem' }}>
            <Moon size={12} /> {t('todNight')}
          </span>
          <span className="chip" style={{ background: '#F7E5EC', color: '#44001a', fontSize: '.74rem' }}>
            <Utensils size={12} /> {t('food_after')}
          </span>
        </div>
      </div>
    </div>
  );
}

const ICONS = [Languages, Mic, Pill, Siren, BookOpen, Users];

export default function Landing() {
  const { t, lang, setLang, langInfo } = useApp();
  const [q, setQ] = useState('');
  const [reply, setReply] = useState('');
  const { speak } = useSpeak(langInfo.speech);
  const { canInstall, installed, promptInstall } = usePwaStatus();

  const askQuick = (e) => {
    e.preventDefault();
    const txt = q.trim();
    if (!txt) return;
    const ans = matchLocalFaq(txt, lang) || FALLBACK[lang] || FALLBACK.en;
    setReply(ans);
    setQ('');
  };

  return (
    <>
      <nav className="land-nav">
        <BrandLogo size={42} subtitle={t('appTagline')} />
        <div className="land-links">
          <a href="#top" className="pill-on">{t('home')}</a>
          <a href="#services">{t('quickActions')}</a>
          <a href="#how">{t('howTitle')}</a>
        </div>
        <div className="row" style={{ gap: '.5rem' }}>
          <LangSwitch />
          {!installed && canInstall && (
            <button className="btn ghost small" onClick={promptInstall}>
              <Download size={15} /> {t('installApp')}
            </button>
          )}
          <Link className="btn ghost small" to="/login">{t('login')}</Link>
          <Link className="btn forest small" to="/register">{t('createAccount')}</Link>
        </div>
      </nav>

      <section className="land-hero-wrap" id="top">
        <div className="land-hero-bg-art" aria-hidden="true">
          <div className="land-hero-bg-glow" />
          <img src="/doctor-hero.png" alt="" className="land-hero-bg-doc" />
        </div>
        <div className="land-hero-grid">
          {/* Left Hero Card */}
          <div className="land-hero-left">
            <div>
              <span className="chip ok" style={{ marginBottom: '.75rem' }}>
                <Sparkles size={14} /> {t('landTagline')}
              </span>
              <h1>
                {t('landTitle')}
              </h1>
              <p className="muted" style={{ fontSize: '1.05rem', marginBottom: '1rem' }}>
                {t('landLead')}
              </p>

              <ul className="land-checks">
                <li><CheckCircle2 size={18} color="#002a22" /> {t('trustOffline')}</li>
                <li><CheckCircle2 size={18} color="#002a22" /> {t('f0t')} &amp; {t('symptoms')}</li>
                <li><CheckCircle2 size={18} color="#002a22" /> {t('trustVoice')}</li>
                <li><CheckCircle2 size={18} color="#44001a" /> {t('trustFree108')}</li>
              </ul>

              <div className="row" style={{ marginTop: '1.1rem' }}>
                <Link className="btn forest" to="/register">
                  {t('ctaCreate')} <ArrowRight size={18} />
                </Link>
                <Link className="btn" to="/login">
                  {t('login')}
                </Link>
              </div>
            </div>

            <div className="land-stats">
              <div className="land-stat-item">
                <Languages size={20} color="#043565" />
                <div><strong>4+</strong><span>{t('statLangs')}</span></div>
              </div>
              <div className="land-stat-item">
                <Siren size={20} color="#44001a" />
                <div><strong>24×7</strong><span>108 &amp; PHC</span></div>
              </div>
              <div className="land-stat-item">
                <Bot size={20} color="#002a22" />
                <div><strong>AI OCR</strong><span>{t('statHandwriting')}</span></div>
              </div>
              <div className="land-stat-item">
                <ShieldCheck size={20} color="#1b1b3a" />
                <div><strong>DPDP</strong><span>{t('statPrivate')}</span></div>
              </div>
            </div>
          </div>

          {/* Right Panel: Swasthya AI Health Assistant Card (matches Reference Image 2) */}
          <div className="ai-hero-card">
            <div className="ai-hero-head">
              <div className="row" style={{ gap: '.55rem' }}>
                <Bot size={22} />
                <strong>{t('aiAssistantTitle')}</strong>
              </div>
              <span className="chip" style={{ background: 'rgba(255,255,255,0.18)', color: '#FFFFFF' }}>
                ● {t('onlineStatus')}
              </span>
            </div>

            <div className="ai-hero-body">
              <div className="ai-greeting-box">
                <strong style={{ color: '#002a22', display: 'block', marginBottom: '.25rem' }}>
                  {t('hello')}!
                </strong>
                <p className="muted" style={{ margin: 0, fontSize: '.92rem' }}>
                  {reply || t('dockHelp')}
                </p>
                {reply && speechSupport.tts && (
                  <button type="button" className="btn ghost small" style={{ marginTop: '.5rem' }} onClick={() => speak(reply)}>
                    <Volume2 size={14} /> {t('listen')}
                  </button>
                )}
              </div>

              <div className="row" style={{ gap: '.4rem', justifyContent: 'center' }}>
                {LANGS.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    className={`btn small ${l.code === lang ? 'forest' : 'ghost'}`}
                    onClick={() => setLang(l.code)}
                  >
                    {l.native}
                  </button>
                ))}
              </div>

              <form className="row" style={{ gap: '.45rem' }} onSubmit={askQuick}>
                <input
                  style={{ flex: 1, minWidth: 0 }}
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={t('typeQ')}
                  aria-label={t('typeQ')}
                />
                <button className="btn forest" aria-label={t('send')}><Send size={18} /></button>
              </form>

              <div className="ai-quick-tiles">
                <Link className="ai-qtile" to="/login">
                  <Activity size={20} color="#043565" />
                  <span>{t('navSymptoms')}</span>
                </Link>
                <Link className="ai-qtile" to="/login">
                  <Pill size={20} color="#002a22" />
                  <span>{t('medications')}</span>
                </Link>
                <Link className="ai-qtile" to="/login">
                  <BookOpen size={20} color="#1b1b3a" />
                  <span>{t('education')}</span>
                </Link>
                <Link className="ai-qtile" to="/login">
                  <Mic size={20} color="#44001a" />
                  <span>{t('voice')}</span>
                </Link>
              </div>

              <Ribbon t={t} />
            </div>
          </div>
        </div>
      </section>

      <section className="features" id="services" aria-label="Features">
        {ICONS.map((Icon, i) => (
          <div className="feature" key={i}>
            <div className={`icon-badge ${i === 3 ? 'danger' : i === 0 || i === 4 ? 'forest' : ''}`}>
              <Icon size={22} aria-hidden />
            </div>
            <h3>{t('f' + i + 't')}</h3>
            <p>{t('f' + i + 'd')}</p>
          </div>
        ))}
      </section>

      <section className="flow" id="how">
        <div className="flow-inner">
          <h2>{t('howTitle')}</h2>
          <ol>{[0, 1, 2, 3, 4, 5, 6].map((i) => <li key={i}>{t('flow' + i)}</li>)}</ol>
        </div>
      </section>

      <footer className="foot">{t('landFoot')}</footer>
    </>
  );
}
