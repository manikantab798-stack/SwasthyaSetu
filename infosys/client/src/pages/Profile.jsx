import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import { LANGS } from '../i18n.js';

export default function Profile() {
  const { user, updateProfile, notify, t } = useApp();
  const [f, setF] = useState({ name: user.name, village: user.village || '', district: user.district || '', caregiverPhone: user.caregiverPhone || '', language: user.language || 'en' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <>
      <div className="pagehead"><h1>{t('profile')}</h1><p className="muted">{t('username')}: <b>{user.username || '—'}</b> · {t('mobile')}: <b>{user.phone}</b>{user.role !== 'patient' && user.verified === false && <> · <span className="chip warn">{t('awaitingApproval')}</span></>}</p></div>
      <form className="panel" style={{ maxWidth: 560 }} onSubmit={async (e) => { e.preventDefault(); const m = await updateProfile(f); notify(m || t('profileSaved')); }}>
        <label htmlFor="n" style={{ marginTop: 0 }}>{t('fullName')}</label><input id="n" value={f.name} onChange={set('name')} />
        <label htmlFor="l">{t('prefLang')}</label><select id="l" value={f.language} onChange={set('language')}>{LANGS.map((l) => <option key={l.code} value={l.code}>{l.native} ({l.name})</option>)}</select>
        <div className="grid2"><div><label htmlFor="v">{t('village')}</label><input id="v" value={f.village} onChange={set('village')} /></div><div><label htmlFor="d">{t('district')}</label><input id="d" value={f.district} onChange={set('district')} /></div></div>
        {user.role === 'patient' && <><label htmlFor="c">{t('caregiverNum')}</label><input id="c" inputMode="numeric" maxLength={10} value={f.caregiverPhone} onChange={set('caregiverPhone')} /></>}
        <button className="btn" style={{ marginTop: '1rem' }}>{t('saveChanges')}</button>
      </form>
      <p style={{ marginTop: '1rem' }}><Link className="btn ghost" to="/app/privacy">{t('privacyLink')}</Link></p>
    </>
  );
}
