import { useEffect, useMemo, useRef } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Home, ScanLine, Mic, Pill, Siren, BookOpen, Users, BarChart3, UserCircle, LogOut, Stethoscope, ClipboardList, ShieldCheck, Volume2, Square, Activity } from 'lucide-react';
import { useApp, todayKey } from '../context/AppContext.jsx';
import { useSpeak, speechSupport } from '../services/speech.js';
import LangSwitch from './LangSwitch.jsx';
import VoiceDock from './VoiceDock.jsx';
import { PolicyBody } from '../pages/Policy.jsx';

// words = what a user can say to open the page by voice (all four languages)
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
  const home = { to: '/app', icon: Home, label: t('home'), end: true, words: W.home };
  const scan = { to: '/app/documents', icon: ScanLine, label: role === 'patient' ? t('documents') : t('explainDoc'), words: W.scan };
  const symptoms = { to: '/app/symptoms', icon: Activity, label: t('navSymptoms'), words: W.symptoms };
  const guide = { to: '/app/education', icon: BookOpen, label: t('education'), words: W.guide };
  const emergency = { to: '/app/emergency', icon: Siren, label: t('emergency'), urgent: true, words: W.emergency };
  const profile = { to: '/app/profile', icon: UserCircle, label: t('profile'), words: W.profile };
  if (role === 'doctor') return [home, { to: '/app/prescribe', icon: Stethoscope, label: t('navPrescribe'), words: W.prescribe }, { to: '/app/patients', icon: Users, label: t('patients'), words: W.patients }, scan, symptoms, profile];
  if (role === 'worker') return [home, { to: '/app/patients', icon: Users, label: t('patients'), words: W.patients }, { to: '/app/visits', icon: ClipboardList, label: t('navVisits'), words: W.visits }, scan, symptoms, guide, emergency, profile];
  if (role === 'admin') return [home, { to: '/app/users', icon: ShieldCheck, label: t('navUsers'), words: W.users }, profile];
  return [home, scan, symptoms, { to: '/app/medications', icon: Pill, label: t('medications'), words: W.meds }, { to: '/app/voice', icon: Mic, label: t('voice'), words: ['voice', 'ask', 'बोल', 'మాట్లాడ', 'பேசி'] }, guide, emergency, profile];
}

export default function Layout() {
  const { user, t, langInfo, logout, meds, doses, notify, setConsent } = useApp();
  const nav = useNavigate();
  const fired = useRef(new Set());
  const tRef = useRef(t); tRef.current = t;
  const { speak, stop, speaking } = useSpeak(langInfo.speech);
  const items = useMemo(() => navFor(user.role, t), [user.role, t]);

  // Reminder engine: checks every 30 s, shows a toast + browser notification.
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

  return (
    <div className="shell">
      {!user.consent?.terms && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label={t('polTitle')}>
          <div className="modal"><h2>{t('polTitle')}</h2><PolicyBody />
            <div className="row"><button className="btn" onClick={() => setConsent({ terms: true }).catch((e) => notify(String(e.message)))}>{t('accept')}</button><button className="btn ghost" onClick={() => { logout(); nav('/'); }}>{t('logout')}</button></div>
          </div>
        </div>
      )}
      <aside className="side">
        <div className="brand">Swasthya Setu</div>
        <nav aria-label="Main">
          {items.map(({ to, icon: Icon, label, end, urgent }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `navlink${isActive ? ' active' : ''}${urgent ? ' urgent' : ''}`}>
              <Icon size={20} aria-hidden /> <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <button className="navlink logout" onClick={() => { logout(); nav('/'); }}><LogOut size={20} aria-hidden /> <span>{t('logout')}</span></button>
      </aside>
      <div className="main">
        <header className="top">
          <div><strong>{t('hello')}, {user.name.split(' ')[0]}</strong><span className="role">{t('role_' + user.role)}</span></div>
          <div className="row">
            {speechSupport.tts && <button className="btn ghost small" onClick={readPage} aria-label={t('readPage')}>{speaking ? <Square size={16} /> : <Volume2 size={16} />} {speaking ? t('stop') : t('readPage')}</button>}
            <LangSwitch />
          </div>
        </header>
        <main className="content"><Outlet /></main>
      </div>
      <VoiceDock items={items} />
    </div>
  );
}
