import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Send, ChevronDown, ChevronUp, ClipboardList, Stethoscope, KeyRound, Plus, Trash2 } from 'lucide-react';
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
  const [openDocId, setOpenDocId] = useState(null);

  // Worker password reset state
  const [resetId, setResetId] = useState(null);
  const [newPw, setNewPw] = useState('');

  // Doctor patient management state
  const [editCond, setEditCond] = useState('');
  const [editAge, setEditAge] = useState('');
  const [medForm, setMedForm] = useState({ name: '', dose: '', time: '08:00', food: 'after', days: '30' });

  const loadPatients = () => {
    http.get('/patients', { params: { q } })
      .then(({ data }) => setRows(data.patients))
      .catch((e) => { notify(errMsg(e)); setRows([]); });
  };

  useEffect(() => {
    const id = setTimeout(loadPatients, 250);
    return () => clearTimeout(id);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadOverview = async (pId) => {
    try {
      const { data } = await http.get(`/patients/${pId}/overview`);
      setOv(data);
      setEditCond(data.patient?.condition || '');
      setEditAge(data.patient?.age ?? '');
    } catch (e) {
      notify(errMsg(e));
    }
  };

  const toggle = async (p) => {
    if (openId === p.id) { setOpenId(null); return; }
    setOpenId(p.id); setOv(null);
    await loadOverview(p.id);
  };

  const send = async (p) => {
    try { await http.post(`/patients/${p.id}/tips`, { category: cat }); notify(t('tipsSent', { c: t('cat_' + cat), n: p.name })); }
    catch (e) { notify(errMsg(e)); }
  };

  const resetPassword = async (e, pId) => {
    e.preventDefault();
    if (newPw.trim().length < 6) return notify('Password must be at least 6 characters.');
    try {
      const { data } = await http.post(`/care/patients/${pId}/reset-password`, { newPassword: newPw.trim() });
      notify(data.message);
      setResetId(null);
      setNewPw('');
    } catch (er) {
      notify(errMsg(er));
    }
  };

  const saveClinical = async (e, pId) => {
    e.preventDefault();
    try {
      await http.put(`/patients/${pId}`, { condition: editCond, age: editAge });
      notify('Patient details updated.');
      loadPatients();
      await loadOverview(pId);
    } catch (er) {
      notify(errMsg(er));
    }
  };

  const addMed = async (e, pId) => {
    e.preventDefault();
    if (!medForm.name.trim()) return notify('Enter medicine name.');
    try {
      await http.post(`/patients/${pId}/medications`, {
        name: medForm.name.trim(),
        dose: medForm.dose.trim(),
        times: [medForm.time || '08:00'],
        food: medForm.food || null,
        days: Number(medForm.days) || 30,
      });
      notify('Medicine added to patient schedule.');
      setMedForm({ name: '', dose: '', time: '08:00', food: 'after', days: '30' });
      await loadOverview(pId);
    } catch (er) {
      notify(errMsg(er));
    }
  };

  const removeMed = async (pId, medId) => {
    try {
      await http.delete(`/patients/${pId}/medications/${medId}`);
      notify('Medicine removed.');
      await loadOverview(pId);
    } catch (er) {
      notify(errMsg(er));
    }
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
                <div>
                  <strong>{p.name}</strong>{' '}
                  <span className="muted">
                    {p.age ? `${p.age} · ` : ''}{p.village} · {p.language.toUpperCase()} · {p.phone}
                  </span>
                  <div className="muted">
                    {p.condition || '—'}
                    {p.healthWorker && user.role === 'doctor' ? ` · HW: ${p.healthWorker.name}` : ''}
                    {p.doctor && user.role === 'worker' ? ` · Doctor: ${p.doctor.name}` : ''}
                  </div>
                </div>
                <div className="row">
                  {p.adherence == null ? <span className="muted">{t('noMedsYetShort')}</span> : <span className={p.adherence < 70 ? 'chip warn' : 'chip ok'}>{t('adherence')}: {p.adherence}%</span>}
                  <button className="btn ghost small" onClick={() => toggle(p)}>{openId === p.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />} {t('details')}</button>
                  {user.role === 'worker' && (
                    <>
                      <Link className="btn ghost small" to="/app/visits" state={{ patientId: p.id }}><ClipboardList size={14} /> {t('recordVisit')}</Link>
                      <button className="btn ghost small" onClick={() => send(p)}><Send size={14} /> {t('sendTips')}</button>
                      <button className="btn ghost small" onClick={() => { setResetId(resetId === p.id ? null : p.id); setNewPw(''); }}>
                        <KeyRound size={14} /> Reset PW
                      </button>
                    </>
                  )}
                  {user.role === 'doctor' && <Link className="btn small" to="/app/prescribe" state={{ patientId: p.id }}><Stethoscope size={14} /> {t('prescribe')}</Link>}
                </div>
              </div>

              {resetId === p.id && user.role === 'worker' && (
                <form className="row" style={{ marginTop: '.6rem', gap: '.5rem' }} onSubmit={(e) => resetPassword(e, p.id)}>
                  <input style={{ maxWidth: 260 }} placeholder="New password (min 6 chars)" value={newPw} onChange={(e) => setNewPw(e.target.value)} />
                  <button className="btn forest small" type="submit">Update Password</button>
                  <button className="btn ghost small" type="button" onClick={() => setResetId(null)}>Cancel</button>
                </form>
              )}

              {openId === p.id && (
                <div className="panel tint" style={{ marginTop: '.7rem' }}>
                  {!ov ? <p>{t('wait')}</p> : (
                    <>
                      <div className="grid2">
                        <div>
                          <h3>{t('currentMeds')}</h3>
                          {ov.medications.length === 0 ? <p className="muted">{t('nothingYet')}</p> : (
                            <ul style={{ paddingLeft: '1.1rem' }}>
                              {ov.medications.map((m) => (
                                <li key={m.id} style={{ marginBottom: '.35rem' }}>
                                  {m.name} {m.dose} · {m.times.join(', ')}
                                  {user.role === 'doctor' && (
                                    <button
                                      type="button"
                                      className="btn ghost small"
                                      style={{ marginLeft: '.5rem', padding: '.15rem .45rem', minHeight: 'auto' }}
                                      onClick={() => removeMed(p.id, m.id)}
                                      title="Remove medicine"
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  )}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                        <div>
                          <h3>{t('recentRecords')}</h3>
                          {ov.documents.length === 0 ? <p className="muted">{t('nothingYet')}</p> : (
                            <ul style={{ paddingLeft: '1.1rem' }}>
                              {ov.documents.map((d) => (
                                <li key={d.id} style={{ marginBottom: '.35rem' }}>
                                  <button
                                    type="button"
                                    className="btn ghost small"
                                    style={{ padding: '.15rem .5rem', minHeight: 'auto', marginRight: '.4rem' }}
                                    onClick={() => setOpenDocId(openDocId === d.id ? null : d.id)}
                                  >
                                    {d.name} · {new Date(d.createdAt).toLocaleDateString()}
                                  </button>
                                  {openDocId === d.id && d.text && (
                                    <pre style={{ margin: '.35rem 0', padding: '.5rem', background: '#fff', borderRadius: 8, border: '1px solid var(--line)', whiteSpace: 'pre-wrap', fontSize: '.82rem' }}>
                                      {d.text}
                                    </pre>
                                  )}
                                </li>
                              ))}
                            </ul>
                          )}
                          <h3>{t('recentVisits')}</h3>
                          {ov.visits.length === 0 ? <p className="muted">{t('nothingYet')}</p> : <ul>{ov.visits.map((v) => <li key={v.id}>{v.date}{v.bp ? ` · BP ${v.bp}` : ''}{v.sugar ? ` · ${t('sugar')} ${v.sugar}` : ''}{v.notes ? ` · ${v.notes}` : ''}</li>)}</ul>}
                        </div>
                      </div>

                      {user.role === 'doctor' && (
                        <div style={{ borderTop: '1px solid var(--line)', marginTop: '.9rem', paddingTop: '.85rem' }}>
                          <div className="grid2">
                            <form onSubmit={(e) => saveClinical(e, p.id)}>
                              <strong>Update Condition / Age</strong>
                              <div className="row" style={{ gap: '.45rem', marginTop: '.4rem' }}>
                                <input style={{ flex: 2 }} placeholder="Condition / Diagnosis" value={editCond} onChange={(e) => setEditCond(e.target.value)} />
                                <input style={{ maxWidth: 85 }} inputMode="numeric" placeholder="Age" value={editAge} onChange={(e) => setEditAge(e.target.value)} />
                                <button className="btn small" type="submit">Save</button>
                              </div>
                            </form>

                            <form onSubmit={(e) => addMed(e, p.id)}>
                              <strong>Add Medicine to Schedule</strong>
                              <div className="row" style={{ gap: '.4rem', marginTop: '.4rem' }}>
                                <input style={{ flex: 2 }} placeholder="Medicine name" value={medForm.name} onChange={(e) => setMedForm({ ...medForm, name: e.target.value })} />
                                <input style={{ flex: 1 }} placeholder="500 mg" value={medForm.dose} onChange={(e) => setMedForm({ ...medForm, dose: e.target.value })} />
                                <input style={{ maxWidth: 110 }} type="time" value={medForm.time} onChange={(e) => setMedForm({ ...medForm, time: e.target.value })} />
                                <button className="btn forest small" type="submit"><Plus size={14} /> Add</button>
                              </div>
                            </form>
                          </div>
                        </div>
                      )}
                    </>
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
