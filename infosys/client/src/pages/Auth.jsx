import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import { LANGS } from '../i18n.js';
import LangSwitch from '../components/LangSwitch.jsx';

export default function Auth({ mode }) {
  const { register, login, demoLogin, lang, t } = useApp();
  const nav = useNavigate();
  const reg = mode === 'register';
  const [f, setF] = useState({ role: 'patient', name: '', username: '', phone: '', identifier: '', password: '', language: lang, village: '', district: '', caregiverPhone: '', facility: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [accept, setAccept] = useState(false);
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
    const msg = reg ? await register({ ...f, username: f.username.trim().toLowerCase(), acceptTerms: true }) : await login(f.identifier.trim(), f.password);
    setBusy(false);
    if (msg) return setErr(msg);
    nav('/app');
  };
  const demo = async (r) => { setBusy(true); const msg = await demoLogin(r); setBusy(false); if (msg) return setErr(msg); nav('/app'); };

  return (
    <div className="auth">
      <div className="art"><Link to="/" style={{ color: 'var(--mist)' }}>← Swasthya Setu</Link><h2>Health advice you can actually follow.</h2><p>Medicines explained in your language, with voice and reminders.</p></div>
      <form className="form" onSubmit={submit} noValidate>
        <div className="row" style={{ justifyContent: 'space-between' }}><h1 style={{ fontSize: '2rem' }}>{reg ? t('createAccount') : t('login')}</h1><LangSwitch /></div>
        {reg ? (
          <>
            <label>{t('iAmA')}</label>
            <div className="seg">
              {[['patient', t('rolePatient')], ['worker', t('roleWorker')], ['doctor', t('roleDoctor')]].map(([v, l]) => (
                <label key={v}><input type="radio" name="role" checked={f.role === v} onChange={() => setF({ ...f, role: v })} /><span>{l}</span></label>
              ))}
            </div>
            <label htmlFor="name">{t('fullName')}</label><input id="name" value={f.name} onChange={set('name')} autoComplete="name" />
            <label htmlFor="un">{t('username')}</label><input id="un" value={f.username} onChange={set('username')} autoComplete="username" autoCapitalize="none" />
            <label htmlFor="phone">{t('mobile')}</label><input id="phone" inputMode="numeric" maxLength={10} value={f.phone} onChange={set('phone')} autoComplete="tel" />
          </>
        ) : (
          <>
            <label htmlFor="idf">{t('idLabel')}</label><input id="idf" value={f.identifier} onChange={set('identifier')} autoComplete="username" autoCapitalize="none" />
          </>
        )}
        <label htmlFor="pw">{t('password')}</label><input id="pw" type="password" value={f.password} onChange={set('password')} autoComplete={reg ? 'new-password' : 'current-password'} />
        {reg && (
          <>
            <label htmlFor="lang">{t('prefLang')}</label>
            <select id="lang" value={f.language} onChange={set('language')}>{LANGS.map((l) => <option key={l.code} value={l.code}>{l.native} ({l.name})</option>)}</select>
            <div className="grid2">
              <div><label htmlFor="v">{t('village')}</label><input id="v" value={f.village} onChange={set('village')} /></div>
              <div><label htmlFor="d">{t('district')}</label><input id="d" value={f.district} onChange={set('district')} /></div>
            </div>
            {f.role === 'patient'
              ? <><label htmlFor="cg">{t('caregiver')}</label><input id="cg" inputMode="numeric" maxLength={10} value={f.caregiverPhone} onChange={set('caregiverPhone')} /></>
              : <><label htmlFor="fc">{t('facility')}</label><input id="fc" value={f.facility} onChange={set('facility')} /></>}
          </>
        )}
        {reg && <label className="check"><input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} /> <span>{t('acceptTermsLbl')} (<Link to="/privacy-policy" target="_blank">{t('policyLink')}</Link>)</span></label>}
        {err && <p className="err" role="alert">{err}</p>}
        <div className="row" style={{ marginTop: '1.2rem' }}>
          <button className="btn" type="submit" disabled={busy}>{busy ? t('wait') : reg ? t('createAccount') : t('login')}</button>
          <Link to={reg ? '/login' : '/register'}>{reg ? t('haveAccount') : t('createAccount')}</Link>
        </div>
        {!reg && (
          <div className="panel tint" style={{ marginTop: '2rem' }}>
            <strong>{t('quickDemo')}</strong><p className="muted">{t('demoSub')}</p>
            <div className="row">{[['patient', t('rolePatient')], ['worker', t('roleWorker')], ['doctor', t('roleDoctor')], ['admin', t('admin')]].map(([r, l]) => <button type="button" className="btn ghost small" key={r} onClick={() => demo(r)} disabled={busy}>{l}</button>)}</div>
          </div>
        )}
      </form>
    </div>
  );
}
