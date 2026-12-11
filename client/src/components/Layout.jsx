import { useEffect, useMemo, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Home, ScanLine, Mic, Pill, Siren, BookOpen, Users, UserCircle,
  LogOut, Stethoscope, ClipboardList, ShieldCheck, Volume2, Square, Activity, PhoneCall,
  Download, WifiOff
} from 'lucide-react';
import { useApp, todayKey } from '../context/AppContext.jsx';
import { useSpeak, speechSupport } from '../services/speech.js';
import { usePwaStatus } from '../services/pwa.js';
import LangSwitch from './LangSwitch.jsx';
import VoiceDock from './VoiceDock.jsx';
import BrandLogo from './BrandLogo.jsx';
import { PolicyBody } from '../pages/Policy.jsx';

const W = {
  home: ['home', 'होम', 'హోమ్', 'முகப்பு'],
  scan: ['scan', 'prescription', 'report', 'document', 'record', 'स्कैन', 'पर्चा', 'रिपोर्ट', 'రిపోర్ట్', 'ప్రిస్క్రిప్షన్', 'స్కాన్', 'அறிக்கை', 'ஸ்கேன்'],
  meds: ['medicine', 'medication', 'tablet', 'दवा', 'మందు', 'மருந்து'],
  guide: ['guide', 'education', 'गाइड', 'గైడ్', 'வழிகாட்டி'],
  emergency: ['emergency', 'ambulance', 'आपातकाल', 'एम्बुलेंस', 'అత్యవసర', 'అంబులెన్స్', 'அவசர', 'ஆம்புலன்ஸ்'],
  profile: ['profile', 'प्रोफ़ाइल', 'ప్రొఫైల్', 'சுயவிவரம்'],
  patients: ['patients', 'patient list', 'मरीज़', 'రోగులు', 'நோயாளிகள்'],
  visits: ['visit', 'विज़िट', 'సందర్శన', 'வருகை'],
  prescribe: ['write prescription', 'prescribe', 'नया पर्चा', 'ప్రిస్క్రిప్షన్ రాయ', 'மருந்துச்சீட்டு எழுது'],
  users: ['users', 'उपयोगकर्ता', 'వినియోగదారులు', 'பயனர்கள்'],
  symptoms: ['symptom', 'symptoms', 'triage', 'लक्षण', 'లక్షణాలు', 'அறிகுறிகள்'],
};

function navFor(role, t) {
  const home = { to: '/app', icon: Home, label: t('home'), end: true, words: W.home, mobile: true };
  const scan = { to: '/app/documents', icon: ScanLine, label: role === 'patient' ? t('documents') : t('explainDoc'), words: W.scan, mobile: true };
  const symptoms = { to: '/app/symptoms', icon: Activity, label: t('navSymptoms'), words: W.symptoms, mobile: true };
  const guide = { to: '/app/education', icon: BookOpen, label: t('education'), words: W.guide, mobile: false };
  const emergency = { to: '/app/emergency', icon: Siren, label: t('emergency'), urgent: true, words: W.emergency, mobile: true };
  const profile = { to: '/app/profile', icon: UserCircle, label: t('profile'), words: W.profile, mobile: role === 'admin' || role === 'doctor' };

  if (role === 'doctor') {
    return [
      home,
      { to: '/app/prescribe', icon: Stethoscope, label: t('navPrescribe'), words: W.prescribe, mobile: true },
      { to: '/app/patients', icon: Users, label: t('patients'), words: W.patients, mobile: true },
      scan,
      { ...symptoms, mobile: false },
      profile,
    ];
  }
  if (role === 'worker') {
    return [
      home,
      { to: '/app/patients', icon: Users, label: t('patients'), words: W.patients, mobile: true },
      { to: '/app/visits', icon: ClipboardList, label: t('navVisits'), words: W.visits, mobile: true },
      scan,
      { ...symptoms, mobile: false },
      guide,
      emergency,
      profile,
    ];
  }
  if (role === 'admin') {
    return [home, { to: '/app/users', icon: ShieldCheck, label: t('navUsers'), words: W.users, mobile: true }, profile];
  }
  return [
    home,
    scan,
    symptoms,
    { to: '/app/medications', icon: Pill, label: t('medications'), words: W.meds, mobile: true },
    { to: '/app/voice', icon: Mic, label: t('voice'), words: ['voice', 'ask', 'बोल', 'మాట్లాడ', 'பேசி'], mobile: false },
    guide,
    emergency,
    profile,
  ];
}

export default function Layout() {
  const { user, t, langInfo, logout, meds, doses, notify, setConsent } = useApp();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const fired = useRef(new Set());
  const tRef = useRef(t); tRef.current = t;
  const { speak, stop, speaking } = useSpeak(langInfo.speech);
  const { canInstall, online, installed, isIos, promptInstall } = usePwaStatus();
  const items = useMemo(() => navFor(user.role, t), [user.role, t]);

  useEffect(() => {
    if (user.role !== 'patient') return undefined;
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    const id = setInterval(() => {
      const hm = new Date().toTimeString().slice(0, 5);
      meds.forEach((m) => m.times.forEach((time) => {
        const key = `${m.id}|${todayKey()}|${time}`;
        if (time === hm && !doses[key] && !fired.current.has(key)) {
          fired.current.add(key);
          const msg = tRef.current('timeFor', { m: `${m.name} ${m.dose}` });
          notify(msg);
          if ('Notification' in window && Notification.permission === 'granted') new Notification(tRef.current('medications'), { body: msg });
        }
      }));
    }, 30000);
    return () => clearInterval(id);
  }, [meds, doses, notify, user.role]);

  const readPage = () => {
    if (speaking) return stop();
    speak((document.querySelector('.content')?.innerText || '').replace(/\s+/g, ' ').slice(0, 2500));
  };

  const firstName = (user.name || 'User').split(' ')[0];
  const initial = firstName.charAt(0).toUpperCase();

  return (
    <div className="shell">
      {!user.consent?.terms && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label={t('polTitle')}>
          <div className="modal">
            <h2>{t('polTitle')}</h2>
            <PolicyBody />
            <div className="row" style={{ marginTop: '1rem' }}>
              <button className="btn" onClick={() => setConsent({ terms: true }).catch((e) => notify(String(e.message)))}>{t('accept')}</button>
              <button className="btn ghost" onClick={() => { logout(); nav('/'); }}>{t('logout')}</button>
            </div>
          </div>
        </div>
      )}

      {/* Forest Green Sidebar (#002a22) + Mobile Material-3 NavigationBar */}
      <aside className="side">
        <div className="side-brand-box">
          <BrandLogo dark size={40} subtitle={t('appTagline')} />
        </div>
        <nav aria-label="Main">
          {items.map(({ to, icon: Icon, label, end, urgent, mobile }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `navlink${isActive ? ' active' : ''}${urgent ? ' urgent' : ''}${!mobile ? ' desktop-only' : ''}`}
            >
              <Icon size={20} aria-hidden /> <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <a className="side-sos-card" href="tel:108">
          <PhoneCall size={20} aria-hidden />
          <span>{t('call108Short')}</span>
        </a>
        <button className="navlink logout" onClick={() => { logout(); nav('/'); }}>
          <LogOut size={20} aria-hidden /> <span>{t('logout')}</span>
        </button>
      </aside>

      <div className="main">
        <header className="top">
          <div className="top-user">
            <Link to="/app/profile" className="top-avatar" title={t('profile')} aria-label={t('profile')}>
              {initial}
            </Link>
            <div>
              <div className="mobile-brand-pill">
                <img src="/swasthya-logo.jpg" alt="" style={{ width: 20, height: 20, borderRadius: 6, objectFit: 'cover' }} />
                Swasthya Setu
              </div>
              <div>
                <strong>{t('hello')}, {firstName}</strong>
                <span className="role">{t('role_' + user.role)}</span>
              </div>
            </div>
          </div>
          <div className="row" style={{ gap: '.5rem' }}>
            {!online && (
              <span className="chip warn" title="Offline mode — cached health guides, meds & local OCR work">
                <WifiOff size={14} /> {t('offlineMode')}
              </span>
            )}
            {!installed && (canInstall || isIos) && (
              <button
                className="btn forest small"
                onClick={() => {
                  if (canInstall) promptInstall();
                  else notify('Tap Share icon in Safari, then "Add to Home Screen" to install Swasthya Setu.');
                }}
                title={t('installApp')}
              >
                <Download size={15} />
                <span>{t('installApp')}</span>
              </button>
            )}
            {speechSupport.tts && (
              <button
                className={`btn small ${speaking ? 'accent' : 'ghost'}`}
                onClick={readPage}
                aria-label={t('readPage')}
                title={t('readPage')}
              >
                {speaking ? <Square size={15} /> : <Volume2 size={15} />}
                <span>{speaking ? t('stop') : t('listen')}</span>
              </button>
            )}
            <LangSwitch />
          </div>
        </header>
        <main className="content"><Outlet /></main>
      </div>
      {pathname !== '/app/voice' && <VoiceDock items={items} />}
    </div>
  );
}
