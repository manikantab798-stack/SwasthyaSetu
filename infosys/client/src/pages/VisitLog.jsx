import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import { http, errMsg } from '../services/api.js';
import PatientPicker from '../components/PatientPicker.jsx';

const empty = { bp: '', sugar: '', weight: '', notes: '', nextVisit: '' };

export default function VisitLog() {
  const { t, notify } = useApp();
  const loc = useLocation();
  const [patient, setPatient] = useState(null);
  const [f, setF] = useState(empty);
  const [visits, setVisits] = useState([]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const load = () => http.get('/visits').then(({ data }) => setVisits(data.visits)).catch((e) => notify(errMsg(e)));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (loc.state?.patientId) http.get(`/patients/${loc.state.patientId}/overview`).then(({ data }) => setPatient(data.patient)).catch(() => {}); }, [loc.state]);

  const save = async (e) => {
    e.preventDefault();
    if (!patient) return notify(t('choosePatient'));
    try { await http.post('/visits', { patientId: patient.id, ...f }); notify(t('visitSaved')); setF(empty); setPatient(null); load(); }
    catch (er) { notify(errMsg(er)); }
  };
  return (
    <>
      <div className="pagehead"><h1>{t('navVisits')}</h1><p className="muted">{t('visitsSub')}</p></div>
      <form className="panel" onSubmit={save}>
        <label style={{ marginTop: 0 }}>{t('patientLbl')}</label><PatientPicker value={patient} onPick={setPatient} />
        <div className="grid2">
          <div><label htmlFor="bp">{t('bp')}</label><input id="bp" placeholder="120/80" value={f.bp} onChange={set('bp')} /></div>
          <div><label htmlFor="sg">{t('sugar')} (mg/dL)</label><input id="sg" inputMode="decimal" value={f.sugar} onChange={set('sugar')} /></div>
          <div><label htmlFor="wt">{t('weight')} (kg)</label><input id="wt" inputMode="decimal" value={f.weight} onChange={set('weight')} /></div>
          <div><label htmlFor="nv">{t('nextVisit')}</label><input id="nv" type="date" value={f.nextVisit} onChange={set('nextVisit')} /></div>
        </div>
        <label htmlFor="nt">{t('notes')}</label><textarea id="nt" style={{ minHeight: 90 }} value={f.notes} onChange={set('notes')} />
        <button className="btn" style={{ marginTop: '1rem' }}>{t('saveVisit')}</button>
      </form>
      <h2 style={{ marginTop: '1.5rem' }}>{t('recentVisits')}</h2>
      {visits.length === 0 ? <div className="panel"><p style={{ margin: 0 }}>{t('nothingYet')}</p></div> : (
        <div className="tablewrap"><table>
          <thead><tr><th>{t('patientLbl')}</th><th>{t('dateLbl')}</th><th>{t('bp')}</th><th>{t('sugar')}</th><th>{t('nextVisit')}</th></tr></thead>
          <tbody>{visits.map((v) => <tr key={v.id}><td>{v.patient?.name}</td><td>{v.date}</td><td>{v.bp || '—'}</td><td>{v.sugar ?? '—'}</td><td>{v.nextVisit || '—'}</td></tr>)}</tbody>
        </table></div>
      )}
    </>
  );
}
