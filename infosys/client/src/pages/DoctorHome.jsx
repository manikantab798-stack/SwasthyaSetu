import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Stethoscope, Users, AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { http, errMsg } from '../services/api.js';

export default function DoctorHome() {
  const { t, user, notify } = useApp();
  const [rx, setRx] = useState([]);
  const [patients, setPatients] = useState([]);
  useEffect(() => {
    if (user.verified === false) return;
    Promise.all([http.get('/prescriptions'), http.get('/patients')]).then(([a, b]) => { setRx(a.data.prescriptions); setPatients(b.data.patients); }).catch((e) => notify(errMsg(e)));
  }, [user.verified, notify]);
  const low = patients.filter((p) => p.adherence != null && p.adherence < 70);
  return (
    <>
      <div className="pagehead"><h1>{t('hello')}, {user.name}</h1><p className="muted">{t('doctorSub')}</p></div>
      {user.verified === false && <div className="notice warn"><AlertTriangle size={18} /> {t('awaitingApprovalLong')}</div>}
      <div className="grid2">
        <div className="panel" style={{ background: 'var(--deep)' }}><Stethoscope color="#B3CFE5" /><h2 style={{ color: 'var(--paper)' }}>{t('navPrescribe')}</h2><p style={{ color: 'var(--mist)' }}>{t('prescribeSub')}</p><Link className="btn light small" to="/app/prescribe">{t('open')}</Link></div>
        <div className="panel"><Users color="#4A7FA7" /><p className="stat">{rx.length}</p><p className="muted">{t('rxWritten')}</p><Link className="btn ghost small" to="/app/patients">{t('patients')}</Link></div>
      </div>
      <div className="grid2" style={{ marginTop: '1rem' }}>
        <div className="panel"><h2>{t('recentRx')}</h2>
          {rx.length === 0 ? <p className="muted">{t('nothingYet')}</p> : rx.slice(0, 6).map((x) => <div className="dose" key={x.id}><div><strong>{x.patient?.name}</strong><div className="muted">{new Date(x.createdAt).toLocaleDateString()}</div></div></div>)}
        </div>
        <div className="panel"><h2>{t('needsAttention')}</h2>
          {low.length === 0 ? <p className="muted">{t('allGood')}</p> : low.slice(0, 6).map((p) => <div className="dose" key={p.id}><div><strong>{p.name}</strong><div className="muted">{p.village}</div></div><span className="chip warn">{t('adherence')}: {p.adherence}%</span></div>)}
        </div>
      </div>
    </>
  );
}
