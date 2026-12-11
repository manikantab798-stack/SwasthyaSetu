import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Stethoscope, Users, AlertTriangle, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { http, errMsg } from '../services/api.js';

export default function DoctorHome() {
  const { t, user, notify } = useApp();
  const [rx, setRx] = useState([]);
  const [patients, setPatients] = useState([]);
  useEffect(() => {
    if (user.verified === false) return;
    Promise.all([http.get('/prescriptions'), http.get('/patients')])
      .then(([a, b]) => { setRx(a.data.prescriptions); setPatients(b.data.patients); })
      .catch((e) => notify(errMsg(e)));
  }, [user.verified, notify]);
  const low = patients.filter((p) => p.adherence != null && p.adherence < 70);
  const hw = user.careTeam?.healthWorker;

  return (
    <>
      <div className="pagehead">
        <h1>{t('hello')}, {user.name}</h1>
        <p className="muted">{t('doctorSub')}</p>
      </div>
      {user.verified === false && <div className="notice warn"><AlertTriangle size={18} /> {t('awaitingApprovalLong')}</div>}

      <div className="panel tint" style={{ marginBottom: '1rem' }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div className="row" style={{ gap: '.65rem' }}>
            <div className="icon-badge forest" style={{ width: 38, height: 38 }}><Users size={19} /></div>
            <div>
              <span className="muted" style={{ fontSize: '.78rem', fontWeight: 700 }}>ASSIGNED HEALTH WORKER</span>
              <div>
                {hw
                  ? <><strong>{hw.name}</strong> {hw.facility ? `· ${hw.facility}` : ''}</>
                  : <span className="muted">No health worker assigned yet (contact administrator).</span>}
              </div>
            </div>
          </div>
          {hw && <span className="chip ok">{hw.phone}</span>}
        </div>
      </div>

      <div className="grid2">
        <Link className="service-tile primary" to="/app/prescribe">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <div className="icon-badge light"><Stethoscope size={24} /></div>
            <ArrowRight size={20} />
          </div>
          <div>
            <h2 style={{ margin: '0 0 .25rem' }}>{t('navPrescribe')}</h2>
            <p style={{ color: '#D7EFEA', margin: 0, fontSize: '.92rem' }}>{t('prescribeSub')}</p>
          </div>
        </Link>

        <div className="service-tile">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <div className="icon-badge"><Users size={24} /></div>
            <span className="chip">{patients.length} {t('patients')}</span>
          </div>
          <div>
            <p className="stat">{rx.length}</p>
            <p className="muted" style={{ margin: 0 }}>{t('rxWritten')}</p>
          </div>
          <div><Link className="btn ghost small" to="/app/patients">{t('patients')}</Link></div>
        </div>
      </div>

      <div className="panel" style={{ marginTop: '1.1rem' }}>
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: '.5rem' }}>
          <h2 style={{ margin: 0 }}>My Assigned Patients ({patients.length})</h2>
          <Link className="btn ghost small" to="/app/patients">{t('openList')}</Link>
        </div>
        {patients.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            No patients are mapped to your health worker yet. Ask an administrator to assign patients.
          </p>
        ) : (
          patients.slice(0, 8).map((p) => (
            <div className="dose" key={p.id}>
              <div>
                <strong>{p.name}</strong>{' '}
                <span className="muted">{p.age ? `${p.age} yrs · ` : ''}{p.village || '—'} · {p.phone}</span>
                <div className="muted" style={{ fontSize: '.85rem' }}>
                  {p.condition || 'No recorded condition'}
                  {p.healthWorker ? ` · HW: ${p.healthWorker.name}` : ''}
                </div>
              </div>
              <div className="row">
                {p.adherence != null && (
                  <span className={p.adherence < 70 ? 'chip warn' : 'chip ok'}>{t('adherence')}: {p.adherence}%</span>
                )}
                <Link className="btn small" to="/app/prescribe" state={{ patientId: p.id }}>
                  <Stethoscope size={14} /> {t('prescribe')}
                </Link>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="grid2" style={{ marginTop: '1.1rem' }}>
        <div className="panel">
          <h2>{t('recentRx')}</h2>
          {rx.length === 0 ? <p className="muted">{t('nothingYet')}</p> : rx.slice(0, 6).map((x) => (
            <div className="dose" key={x.id}>
              <div>
                <strong>{x.patient?.name}</strong>
                <div className="muted" style={{ fontSize: '.88rem' }}>{new Date(x.createdAt).toLocaleDateString()}</div>
              </div>
            </div>
          ))}
        </div>
        <div className="panel">
          <h2>{t('needsAttention')}</h2>
          {low.length === 0 ? <p className="muted">{t('allGood')}</p> : low.slice(0, 6).map((p) => (
            <div className="dose" key={p.id}>
              <div>
                <strong>{p.name}</strong>
                <div className="muted" style={{ fontSize: '.88rem' }}>{p.village}</div>
              </div>
              <span className="chip warn">{t('adherence')}: {p.adherence}%</span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
