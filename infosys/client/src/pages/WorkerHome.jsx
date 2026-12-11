import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, Users, ScanLine, AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { http, errMsg } from '../services/api.js';

export default function WorkerHome() {
  const { t, user, notify } = useApp();
  const [patients, setPatients] = useState([]);
  const [due, setDue] = useState([]);
  useEffect(() => {
    if (user.verified === false) return;
    Promise.all([http.get('/patients'), http.get('/visits/due')]).then(([p, d]) => { setPatients(p.data.patients); setDue(d.data.due); }).catch((e) => notify(errMsg(e)));
  }, [user.verified, notify]);
  const low = patients.filter((p) => p.adherence != null && p.adherence < 70);

  return (
    <>
      <div className="pagehead"><h1>{t('hello')}, {user.name.split(' ')[0]}</h1><p className="muted">{t('workerSub')}</p></div>
      {user.verified === false && <div className="notice warn"><AlertTriangle size={18} /> {t('awaitingApprovalLong')}</div>}
      <div className="grid2">
        <div className="panel"><Users color="#4A7FA7" /><p className="stat">{patients.length}</p><p className="muted">{t('patients')}</p><Link className="btn ghost small" to="/app/patients">{t('openList')}</Link></div>
        <div className="panel"><ClipboardList color="#4A7FA7" /><p className="stat">{due.length}</p><p className="muted">{t('followUpsDue')}</p><Link className="btn ghost small" to="/app/visits">{t('recordVisit')}</Link></div>
      </div>
      <div className="grid2" style={{ marginTop: '1rem' }}>
        <div className="panel"><h2>{t('followUpsDue')}</h2>
          {due.length === 0 ? <p className="muted">{t('nothingDue')}</p> : due.map((d) => (
            <div className="dose" key={d.patient.id}><div><strong>{d.patient.name}</strong><div className="muted">{d.patient.village} · {d.nextVisit}</div></div>
              <div className="row">{d.overdue && <span className="chip warn">{t('overdue')}</span>}<Link className="btn ghost small" to="/app/visits" state={{ patientId: d.patient.id }}>{t('recordVisit')}</Link></div></div>
          ))}
        </div>
        <div className="panel"><h2>{t('needsAttention')}</h2>
          {low.length === 0 ? <p className="muted">{t('allGood')}</p> : low.map((p) => (
            <div className="dose" key={p.id}><div><strong>{p.name}</strong><div className="muted">{p.village}</div></div><span className="chip warn">{t('adherence')}: {p.adherence}%</span></div>
          ))}
        </div>
      </div>
      <div className="panel tint" style={{ marginTop: '1rem' }}><ScanLine /> <b>{t('explainDoc')}</b><p style={{ margin: '.3rem 0 .6rem' }}>{t('explainDocSub')}</p><Link className="btn small" to="/app/documents">{t('open')}</Link></div>
    </>
  );
}
