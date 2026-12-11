import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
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
  const stats = [['stPatients', T.patients], ['stStaff', T.workers + (T.doctors || 0)], ['stExplained', T.translations], ['stDocs', T.documents], ['stMeds', T.medications], ['stAdh', T.adherence == null ? '—' : T.adherence + '%']];
  return (
    <>
      <div className="pagehead"><h1>{t('admin')}</h1><p className="muted">{t('liveFigures')}</p></div>
      <div className="grid2">{stats.map(([k, v]) => <div className="panel" key={k}><p className="stat">{v}</p><p className="muted" style={{ margin: 0 }}>{t(k)}</p></div>)}</div>
      <div className="grid2" style={{ marginTop: '1rem' }}>
        <div className="panel"><h3>{t('explainedWeek')}</h3><div className="bars" style={{ marginBottom: '2rem' }}>{d.week.map(([day, v]) => <div key={day} style={{ height: (v / max) * 100 + '%' }} title={`${v}`}><span>{day}</span></div>)}</div></div>
        <div className="panel"><h3>{t('byLanguage')}</h3>{d.byLang.map(([l, v]) => <div key={l} style={{ marginBottom: '.8rem' }}><div className="row" style={{ justifyContent: 'space-between' }}><span>{l}</span><strong>{v}</strong></div><div className="hbar"><i style={{ width: (v / maxL) * 100 + '%' }} /></div></div>)}</div>
      </div>
      <div className="panel" style={{ marginTop: '1rem' }}><h3>{t('sysMonitor')}</h3>{d.status.map(([s, v]) => <div className="dose" key={s}><span>{s}</span><span className={`chip ${v === 'Disconnected' ? 'warn' : 'ok'}`}>{v}</span></div>)}</div>
      <div style={{ marginTop: '1rem' }}><Link className="btn" to="/app/users">{t('navUsers')}</Link></div>
    </>
  );
}
