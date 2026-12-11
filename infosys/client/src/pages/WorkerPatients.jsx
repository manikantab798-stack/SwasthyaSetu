import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Send, ChevronDown, ChevronUp, ClipboardList, Stethoscope } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { http, errMsg } from '../services/api.js';
import { EDU } from './kb.js';

export default function WorkerPatients() {
  const { t, notify, user } = useApp();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('Maternal');
  const [rows, setRows] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [ov, setOv] = useState(null);

  useEffect(() => {
    const id = setTimeout(() => {
      http.get('/patients', { params: { q } }).then(({ data }) => setRows(data.patients)).catch((e) => { notify(errMsg(e)); setRows([]); });
    }, 250);
    return () => clearTimeout(id);
  }, [q, notify]);

  const toggle = async (p) => {
    if (openId === p.id) { setOpenId(null); return; }
    setOpenId(p.id); setOv(null);
    try { setOv((await http.get(`/patients/${p.id}/overview`)).data); } catch (e) { notify(errMsg(e)); }
  };
  const send = async (p) => {
    try { await http.post(`/patients/${p.id}/tips`, { category: cat }); notify(t('tipsSent', { c: t('cat_' + cat), n: p.name })); }
    catch (e) { notify(errMsg(e)); }
  };

  return (
    <>
      <div className="pagehead"><h1>{t('patients')}</h1><p className="muted">{t(user.role === 'doctor' ? 'patientsSubDoc' : 'patientsSub')}</p></div>
      <div className="row" style={{ marginBottom: '1rem' }}>
        <input style={{ maxWidth: 320 }} placeholder={t('searchPlaceholder')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('searchPlaceholder')} />
        {user.role === 'worker' && <select style={{ maxWidth: 220 }} value={cat} onChange={(e) => setCat(e.target.value)} aria-label={t('contentToSend')}>{Object.keys(EDU).map((k) => <option key={k} value={k}>{t('cat_' + k)}</option>)}</select>}
      </div>
      {rows === null ? <p>{t('wait')}</p> : rows.length === 0 ? <div className="panel"><p style={{ margin: 0 }}>{t('noPatients')}</p></div> : (
        <div className="panel">
          {rows.map((p) => (
            <div key={p.id} style={{ borderBottom: '1px solid var(--line)', padding: '.7rem 0' }}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <div><strong>{p.name}</strong> <span className="muted">{p.age ? `${p.age} · ` : ''}{p.village} · {p.language.toUpperCase()}</span>
                  <div className="muted">{p.condition || '—'}</div></div>
                <div className="row">
                  {p.adherence == null ? <span className="muted">{t('noMedsYetShort')}</span> : <span className={p.adherence < 70 ? 'chip warn' : 'chip ok'}>{t('adherence')}: {p.adherence}%</span>}
                  <button className="btn ghost small" onClick={() => toggle(p)}>{openId === p.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />} {t('details')}</button>
                  {user.role === 'worker' && <><Link className="btn ghost small" to="/app/visits" state={{ patientId: p.id }}><ClipboardList size={14} /> {t('recordVisit')}</Link>
                    <button className="btn ghost small" onClick={() => send(p)}><Send size={14} /> {t('sendTips')}</button></>}
                  {user.role === 'doctor' && <Link className="btn small" to="/app/prescribe" state={{ patientId: p.id }}><Stethoscope size={14} /> {t('prescribe')}</Link>}
                </div>
              </div>
              {openId === p.id && (
                <div className="panel tint" style={{ marginTop: '.7rem' }}>
                  {!ov ? <p>{t('wait')}</p> : (
                    <div className="grid2">
                      <div><h3>{t('currentMeds')}</h3>{ov.medications.length === 0 ? <p className="muted">{t('nothingYet')}</p> : <ul>{ov.medications.map((m) => <li key={m.id}>{m.name} {m.dose} · {m.times.join(', ')}</li>)}</ul>}</div>
                      <div><h3>{t('recentRecords')}</h3>{ov.documents.length === 0 ? <p className="muted">{t('nothingYet')}</p> : <ul>{ov.documents.map((d) => <li key={d.id}>{d.name} · {new Date(d.createdAt).toLocaleDateString()}</li>)}</ul>}
                        <h3>{t('recentVisits')}</h3>{ov.visits.length === 0 ? <p className="muted">{t('nothingYet')}</p> : <ul>{ov.visits.map((v) => <li key={v.id}>{v.date}{v.bp ? ` · BP ${v.bp}` : ''}{v.sugar ? ` · ${t('sugar')} ${v.sugar}` : ''}{v.notes ? ` · ${v.notes}` : ''}</li>)}</ul>}</div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
