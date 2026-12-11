import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Stethoscope, Languages, FileText, Pill, Activity, GitBranch, KeyRound } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { http, errMsg } from '../services/api.js';

export default function Admin() {
  const { t, notify } = useApp();
  const [d, setD] = useState(null);
  useEffect(() => { http.get('/admin/analytics').then(({ data }) => setD(data)).catch((e) => notify(errMsg(e))); }, [notify]);
  if (!d) return <p>{t('wait')}</p>;

  const max = Math.max(1, ...d.week.map((w) => w[1]));
  const maxL = Math.max(1, ...d.byLang.map((l) => l[1]));
  const T = d.totals;
  const stats = [
    ['stPatients', T.patients, Users],
    ['stStaff', T.workers + (T.doctors || 0), Stethoscope],
    ['stExplained', T.translations, Languages],
    ['stDocs', T.documents, FileText],
    ['stMeds', T.medications, Pill],
    ['stAdh', T.adherence == null ? '—' : T.adherence + '%', Activity]
  ];

  return (
    <>
      <div className="pagehead">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1>{t('admin')}</h1>
            <p className="muted">{t('liveFigures')}</p>
          </div>
          <Link className="btn forest" to="/app/users">
            <GitBranch size={17} /> Manage Care Hierarchy &amp; Users
          </Link>
        </div>
      </div>

      {T.pendingRequests > 0 && (
        <div className="notice warn" style={{ marginBottom: '1rem', justifyContent: 'space-between' }}>
          <span className="row" style={{ gap: '.45rem' }}>
            <KeyRound size={18} /> {T.pendingRequests} pending checkup / password reset request(s) across the care network.
          </span>
          <Link className="btn small" to="/app/users">Review Requests</Link>
        </div>
      )}

      <div className="grid3">
        {stats.map(([k, v, Icon]) => (
          <div className="panel" key={k}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="icon-badge" style={{ width: 40, height: 40 }}><Icon size={19} /></div>
              <p className="stat" style={{ margin: 0 }}>{v}</p>
            </div>
            <p className="muted" style={{ margin: '.65rem 0 0', fontWeight: 700, fontSize: '.9rem' }}>{t(k)}</p>
          </div>
        ))}
      </div>

      <div className="grid2" style={{ marginTop: '1.1rem' }}>
        <div className="panel">
          <h3>{t('explainedWeek')}</h3>
          <div className="bars" style={{ marginBottom: '2rem', marginTop: '1rem' }}>
            {d.week.map(([day, v]) => <div key={day} style={{ height: (v / max) * 100 + '%' }} title={`${v}`}><span>{day}</span></div>)}
          </div>
        </div>
        <div className="panel">
          <h3>{t('byLanguage')}</h3>
          {d.byLang.map(([l, v]) => (
            <div key={l} style={{ marginBottom: '.85rem' }}>
              <div className="row" style={{ justifyContent: 'space-between', marginBottom: '.25rem' }}>
                <span>{l}</span><strong>{v}</strong>
              </div>
              <div className="hbar"><i style={{ width: (v / maxL) * 100 + '%' }} /></div>
            </div>
          ))}
        </div>
      </div>

      <div className="panel" style={{ marginTop: '1.1rem' }}>
        <h3>{t('sysMonitor')}</h3>
        {d.status.map(([s, v]) => (
          <div className="dose" key={s}>
            <span>{s}</span>
            <span className={`chip ${v === 'Disconnected' ? 'warn' : 'ok'}`}>{v}</span>
          </div>
        ))}
      </div>

      <div style={{ marginTop: '1.1rem' }}>
        <Link className="btn" to="/app/users">{t('navUsers')}</Link>
      </div>
    </>
  );
}
