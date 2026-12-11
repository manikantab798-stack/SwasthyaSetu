import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound, Phone, HelpCircle, Sparkles, Server } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { LANGS } from '../i18n.js';
import { http, errMsg, getApiBase, setApiBase } from '../services/api.js';
import LangSwitch from '../components/LangSwitch.jsx';
import BrandLogo from '../components/BrandLogo.jsx';

export default function Auth({ mode }) {
  const { register, login, lang, t } = useApp();
  const nav = useNavigate();
  const reg = mode === 'register';
  const [f, setF] = useState({
    role: 'patient', name: '', username: '', phone: '', identifier: '',
    password: '', language: lang, village: '', district: '', caregiverPhone: '', facility: '',
    age: '', condition: '', symptoms: [], preferredWorkerId: '', specialty: 'general'
  });
  const [careOpts, setCareOpts] = useState({ symptoms: [], specialties: [], workers: [] });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [accept, setAccept] = useState(false);

  useEffect(() => {
    if (!reg) return;
    http.get('/auth/care-options', { params: { lang: f.language || lang } })
      .then(({ data }) => setCareOpts(data))
      .catch(() => {});
  }, [reg, f.language, lang]);

  const toggleSymptom = (id) => {
    setF((prev) => ({
      ...prev,
      symptoms: prev.symptoms.includes(id)
        ? prev.symptoms.filter((x) => x !== id)
        : [...prev.symptoms, id],
    }));
  };

  // Forgot password state (patients reach out to their assigned health worker)
  const [showForgot, setShowForgot] = useState(false);
  const [fpId, setFpId] = useState('');
  const [fpNote, setFpNote] = useState('');
  const [fpBusy, setFpBusy] = useState(false);
  const [fpResult, setFpResult] = useState(null);
  const [fpErr, setFpErr] = useState('');

  // Optional mobile Server URL setting (for Android APK connecting to LAN or hosted backend)
  const isNative = typeof window !== 'undefined' && !!window.Capacitor?.isNativePlatform?.();
  const [showSrv, setShowSrv] = useState(isNative);
  const [srvUrl, setSrvUrl] = useState(() => getApiBase());
  const [srvMsg, setSrvMsg] = useState('');

  const testAndSaveServer = async (e) => {
    e.preventDefault();
    const saved = setApiBase(srvUrl);
    setSrvUrl(saved);
    setSrvMsg('Checking...');
    try {
      const { data } = await http.get('/health');
      setSrvMsg(`Connected (${data.status}) -> ${saved}`);
    } catch (er) {
      setSrvMsg(errMsg(er));
    }
  };

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    if (reg) {
      if (!f.name.trim()) return setErr(t('errName'));
      if (!/^[A-Za-z0-9._]{3,30}$/.test(f.username.trim())) return setErr(t('errUser'));
      if (!/^\d{10}$/.test(f.phone)) return setErr(t('errPhone'));
      if (f.password.length < 6) return setErr(t('errPwShort'));
      if (!accept) return setErr(t('termsErr'));
    } else {
      if (!f.identifier.trim()) return setErr(t('errId'));
      if (!f.password) return setErr(t('errPw'));
    }
    setBusy(true);
    const msg = reg
      ? await register({ ...f, username: f.username.trim().toLowerCase(), acceptTerms: true })
      : await login(f.identifier.trim(), f.password);
    setBusy(false);
    if (msg) return setErr(msg);
    nav('/app');
  };

  const submitForgot = async (e) => {
    e.preventDefault();
    setFpErr('');
    setFpResult(null);
    if (!fpId.trim()) return setFpErr(t('errId'));
    setFpBusy(true);
    try {
      const { data } = await http.post('/auth/forgot-password', { identifier: fpId.trim(), note: fpNote.trim() });
      setFpResult(data);
    } catch (er) {
      setFpErr(errMsg(er));
    }
    setFpBusy(false);
  };

  const roles = [
    ['patient', t('rolePatient')],
    ['worker', t('roleWorker')],
    ['doctor', t('roleDoctor')],
  ];

  return (
    <div className="auth">
      <div className="art">
        <Link to="/" className="row" style={{ color: '#D7EFEA', textDecoration: 'none', fontWeight: 700 }}>
          <ArrowLeft size={18} /> Swasthya Setu
        </Link>
        <div>
          <div style={{ marginBottom: '1.25rem' }}>
            <BrandLogo dark size={54} subtitle={t('appTagline')} />
          </div>
          <h2>{t('landTitle')}</h2>
          <p style={{ color: '#D7EFEA', fontSize: '1.02rem' }}>{t('landLead')}</p>
        </div>
        <div className="row" style={{ gap: '.5rem' }}>
          <span className="chip" style={{ background: 'rgba(255,255,255,0.16)', color: '#FFFFFF' }}>English</span>
          <span className="chip" style={{ background: 'rgba(255,255,255,0.16)', color: '#FFFFFF' }}>हिन्दी</span>
          <span className="chip" style={{ background: 'rgba(255,255,255,0.16)', color: '#FFFFFF' }}>తెలుగు</span>
          <span className="chip" style={{ background: 'rgba(255,255,255,0.16)', color: '#FFFFFF' }}>தமிழ்</span>
        </div>
      </div>

      <div className="form">
        <form onSubmit={submit} noValidate>
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: '1rem' }}>
            <Link to="/" className="mobile-brand-pill" style={{ textDecoration: 'none' }}>
              <ArrowLeft size={16} /> Swasthya Setu
            </Link>
            <LangSwitch />
          </div>

          <h1 style={{ fontSize: '2rem', marginBottom: '.25rem' }}>{reg ? t('createAccount') : t('login')}</h1>
          <p className="muted" style={{ marginBottom: '1.25rem' }}>
            {reg ? t('appTagline') : 'Sign in with your mobile number or username'}
          </p>

          {reg ? (
            <>
              <label style={{ marginTop: 0 }}>{t('iAmA')}</label>
              <div className="seg">
                {roles.map(([v, l]) => (
                  <label key={v}>
                    <input type="radio" name="role" checked={f.role === v} onChange={() => setF({ ...f, role: v })} />
                    <span>{l}</span>
                  </label>
                ))}
              </div>
              <label htmlFor="name">{t('fullName')}</label>
              <input id="name" value={f.name} onChange={set('name')} autoComplete="name" />
              <label htmlFor="un">{t('username')}</label>
              <input id="un" value={f.username} onChange={set('username')} autoComplete="username" autoCapitalize="none" />
              <label htmlFor="phone">{t('mobile')}</label>
              <input id="phone" inputMode="numeric" maxLength={10} value={f.phone} onChange={set('phone')} autoComplete="tel" />
            </>
          ) : (
            <>
              <label htmlFor="idf" style={{ marginTop: 0 }}>{t('idLabel')}</label>
              <input id="idf" value={f.identifier} onChange={set('identifier')} autoComplete="username" autoCapitalize="none" />
            </>
          )}

          <label htmlFor="pw">{t('password')}</label>
          <input id="pw" type="password" value={f.password} onChange={set('password')} autoComplete={reg ? 'new-password' : 'current-password'} />

          {reg && (
            <>
              <label htmlFor="lang">{t('prefLang')}</label>
              <select id="lang" value={f.language} onChange={set('language')}>
                {LANGS.map((l) => <option key={l.code} value={l.code}>{l.native} ({l.name})</option>)}
              </select>
              <div className="grid2">
                <div><label htmlFor="v">{t('village')}</label><input id="v" value={f.village} onChange={set('village')} /></div>
                <div><label htmlFor="d">{t('district')}</label><input id="d" value={f.district} onChange={set('district')} /></div>
              </div>
              {f.role === 'patient' && (
                <>
                  <div className="grid2">
                    <div>
                      <label htmlFor="age">{t('ageLbl')}</label>
                      <input id="age" inputMode="numeric" maxLength={3} value={f.age} onChange={set('age')} placeholder="e.g. 35" />
                    </div>
                    <div>
                      <label htmlFor="cg">{t('caregiver')}</label>
                      <input id="cg" inputMode="numeric" maxLength={10} value={f.caregiverPhone} onChange={set('caregiverPhone')} />
                    </div>
                  </div>

                  {careOpts.symptoms.length > 0 && (
                    <div style={{ marginTop: '.75rem' }}>
                      <label style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '.4rem' }}>
                        <Sparkles size={15} color="#005F73" /> Current Health Symptoms (Auto-matches best Doctor &amp; Health Worker)
                      </label>
                      <div className="row" style={{ gap: '.4rem', flexWrap: 'wrap' }}>
                        {careOpts.symptoms.map((s) => {
                          const on = f.symptoms.includes(s.id);
                          return (
                            <button
                              type="button"
                              key={s.id}
                              className={`btn small ${on ? 'forest' : 'ghost'}`}
                              onClick={() => toggleSymptom(s.id)}
                            >
                              {on ? '✓ ' : ''}{s.title}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <label htmlFor="cond">Health Problem / Condition (optional)</label>
                  <input
                    id="cond"
                    value={f.condition}
                    onChange={set('condition')}
                    placeholder="e.g. Fever, Diabetes, Pregnancy checkup, Tooth pain"
                  />

                  {careOpts.workers.length > 0 && (
                    <>
                      <label htmlFor="pwk">Care Team Assignment</label>
                      <select id="pwk" value={f.preferredWorkerId} onChange={set('preferredWorkerId')}>
                        <option value="">Auto-assign based on my symptoms (Recommended)</option>
                        {careOpts.workers.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.name}{w.village ? ` (${w.village})` : ''}{w.doctor ? ` → ${w.doctor.name}` : ''}
                          </option>
                        ))}
                      </select>
                    </>
                  )}
                </>
              )}
              {(f.role === 'worker' || f.role === 'doctor') && (
                <>
                  <label htmlFor="fc">{t('facility')}</label>
                  <input id="fc" value={f.facility} onChange={set('facility')} />
                  {careOpts.specialties.length > 0 && (
                    <>
                      <label htmlFor="sp">Medical Specialty / Focus Area</label>
                      <select id="sp" value={f.specialty} onChange={set('specialty')}>
                        {careOpts.specialties.map((s) => (
                          <option key={s.key} value={s.key}>{s.label}</option>
                        ))}
                      </select>
                    </>
                  )}
                </>
              )}
            </>
          )}

          {reg && (
            <label className="check">
              <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} />
              <span>{t('acceptTermsLbl')} (<Link to="/privacy-policy" target="_blank">{t('policyLink')}</Link>)</span>
            </label>
          )}

          {err && <p className="err" role="alert" style={{ marginTop: '.75rem' }}>{err}</p>}

          <div className="row" style={{ marginTop: '1.25rem', justifyContent: 'space-between' }}>
            <div className="row">
              <button className="btn forest" type="submit" disabled={busy}>{busy ? t('wait') : reg ? t('createAccount') : t('login')}</button>
              <Link to={reg ? '/login' : '/register'} style={{ fontWeight: 700 }}>{reg ? t('haveAccount') : t('createAccount')}</Link>
            </div>
            {!reg && (
              <button
                type="button"
                className="btn ghost small"
                onClick={() => { setShowForgot((x) => !x); setFpResult(null); setFpErr(''); }}
              >
                <HelpCircle size={15} /> Forgot password?
              </button>
            )}
          </div>
        </form>

        {!reg && showForgot && (
          <form className="panel tint" style={{ marginTop: '1.35rem' }} onSubmit={submitForgot}>
            <div className="row" style={{ gap: '.45rem', marginBottom: '.4rem' }}>
              <KeyRound size={18} color="#002a22" />
              <strong>Forgot password? Reach out to your health worker</strong>
            </div>
            <p className="muted" style={{ margin: '0 0 .75rem', fontSize: '.9rem' }}>
              Enter your registered mobile number or username. We will send a reset request to your assigned health worker and show their contact details.
            </p>
            <label htmlFor="fpid" style={{ marginTop: 0 }}>{t('idLabel')}</label>
            <input id="fpid" value={fpId} onChange={(e) => setFpId(e.target.value)} placeholder="Mobile number or username" />
            <label htmlFor="fpnote">Message (optional)</label>
            <input id="fpnote" value={fpNote} onChange={(e) => setFpNote(e.target.value)} placeholder="e.g. Please reset my password" />
            {fpErr && <p className="err" role="alert" style={{ marginTop: '.6rem' }}>{fpErr}</p>}
            {fpResult && (
              <div className="notice" style={{ marginTop: '.75rem', display: 'block' }}>
                <p style={{ margin: 0, fontWeight: 700 }}>{fpResult.message}</p>
                {fpResult.healthWorker && (
                  <div className="row" style={{ marginTop: '.5rem', justifyContent: 'space-between' }}>
                    <span>
                      <b>{fpResult.healthWorker.name}</b>
                      {fpResult.healthWorker.facility ? ` · ${fpResult.healthWorker.facility}` : ''}
                    </span>
                    <a className="btn forest small" href={`tel:${fpResult.healthWorker.phone}`}>
                      <Phone size={14} /> Call {fpResult.healthWorker.phone}
                    </a>
                  </div>
                )}
              </div>
            )}
            <div className="row" style={{ marginTop: '.85rem' }}>
              <button className="btn forest small" type="submit" disabled={fpBusy}>
                {fpBusy ? t('wait') : 'Send reset request'}
              </button>
              <button type="button" className="btn ghost small" onClick={() => setShowForgot(false)}>
                {t('close')}
              </button>
            </div>
          </form>
        )}

        <div style={{ marginTop: '1.25rem' }}>
          <button type="button" className="btn ghost small" onClick={() => setShowSrv((x) => !x)}>
            <Server size={14} /> Server URL ({getApiBase()})
          </button>
          {showSrv && (
            <form className="panel tint" style={{ marginTop: '.6rem' }} onSubmit={testAndSaveServer}>
              <label htmlFor="srvurl" style={{ marginTop: 0, fontSize: '.86rem' }}>Backend API URL (for Mobile App / LAN)</label>
              <div className="row" style={{ gap: '.45rem' }}>
                <input
                  id="srvurl"
                  style={{ flex: 1 }}
                  value={srvUrl}
                  onChange={(e) => setSrvUrl(e.target.value)}
                  placeholder="http://10.204.60.93:5000/api or https://your-api.com/api"
                />
                <button className="btn forest small" type="submit">Save &amp; Test</button>
              </div>
              {srvMsg && <p className="muted" style={{ margin: '.45rem 0 0', fontSize: '.84rem', fontWeight: 700 }}>{srvMsg}</p>}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
