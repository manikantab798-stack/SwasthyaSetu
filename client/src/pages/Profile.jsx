import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, LogOut } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { LANGS } from '../i18n.js';

export default function Profile() {
  const { user, updateProfile, notify, t, logout } = useApp();
  const nav = useNavigate();
  const [f, setF] = useState({
    name: user.name,
    village: user.village || '',
    district: user.district || '',
    caregiverPhone: user.caregiverPhone || '',
    language: user.language || 'en'
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <>
      <div className="pagehead">
        <h1>{t('profile')}</h1>
        <p className="muted">
          {t('username')}: <b>{user.username || '—'}</b> · {t('mobile')}: <b>{user.phone}</b>
          {user.role !== 'patient' && user.verified === false && <> · <span className="chip warn">{t('awaitingApproval')}</span></>}
        </p>
      </div>

      {user.role === 'patient' && (
        <div className="panel tint" style={{ maxWidth: 580, marginBottom: '1rem' }}>
          <strong>My Care Team</strong>
          <div className="muted" style={{ marginTop: '.35rem', fontSize: '.92rem' }}>
            <div>Health Worker: <b>{user.careTeam?.healthWorker ? `${user.careTeam.healthWorker.name} (${user.careTeam.healthWorker.phone})` : 'Not assigned yet'}</b></div>
            <div>Mapped Doctor: <b>{user.careTeam?.doctor ? `${user.careTeam.doctor.name} (${user.careTeam.doctor.facility || user.careTeam.doctor.phone})` : 'Not mapped yet'}</b></div>
          </div>
        </div>
      )}
      {user.role === 'worker' && (
        <div className="panel tint" style={{ maxWidth: 580, marginBottom: '1rem' }}>
          <strong>Mapped Doctor:</strong>{' '}
          <span>{user.careTeam?.doctor ? `${user.careTeam.doctor.name} (${user.careTeam.doctor.facility || user.careTeam.doctor.phone})` : 'Not mapped yet'}</span>
        </div>
      )}
      {user.role === 'doctor' && (
        <div className="panel tint" style={{ maxWidth: 580, marginBottom: '1rem' }}>
          <strong>Assigned Health Worker:</strong>{' '}
          <span>{user.careTeam?.healthWorker ? `${user.careTeam.healthWorker.name} (${user.careTeam.healthWorker.phone})` : 'Not assigned yet'}</span>
        </div>
      )}

      <form className="panel" style={{ maxWidth: 580 }} onSubmit={async (e) => { e.preventDefault(); const m = await updateProfile(f); notify(m || t('profileSaved')); }}>
        <label htmlFor="n" style={{ marginTop: 0 }}>{t('fullName')}</label>
        <input id="n" value={f.name} onChange={set('name')} />

        <label htmlFor="l">{t('prefLang')}</label>
        <select id="l" value={f.language} onChange={set('language')}>
          {LANGS.map((l) => <option key={l.code} value={l.code}>{l.native} ({l.name})</option>)}
        </select>

        <div className="grid2">
          <div><label htmlFor="v">{t('village')}</label><input id="v" value={f.village} onChange={set('village')} /></div>
          <div><label htmlFor="d">{t('district')}</label><input id="d" value={f.district} onChange={set('district')} /></div>
        </div>

        {user.role === 'patient' && (
          <>
            <label htmlFor="c">{t('caregiverNum')}</label>
            <input id="c" inputMode="numeric" maxLength={10} value={f.caregiverPhone} onChange={set('caregiverPhone')} />
          </>
        )}

        <div className="row" style={{ marginTop: '1.15rem' }}>
          <button className="btn">{t('saveChanges')}</button>
        </div>
      </form>

      <div className="row" style={{ marginTop: '1.1rem' }}>
        <Link className="btn ghost" to="/app/privacy"><ShieldCheck size={17} /> {t('privacyLink')}</Link>
        <button className="btn ghost" onClick={() => { logout(); nav('/'); }}><LogOut size={17} /> {t('logout')}</button>
      </div>
    </>
  );
}
