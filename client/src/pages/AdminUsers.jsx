import { useEffect, useState } from 'react';
import { GitBranch, Users, KeyRound, CheckCircle2, Stethoscope, UserCheck } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { http, errMsg } from '../services/api.js';

export default function AdminUsers() {
  const { t, notify } = useApp();
  const [tab, setTab] = useState('hierarchy');
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [rows, setRows] = useState(null);
  const [hier, setHier] = useState(null);
  const [resetId, setResetId] = useState(null);
  const [newPw, setNewPw] = useState('');

  const loadHierarchy = () =>
    http.get('/admin/hierarchy')
      .then(({ data }) => setHier(data))
      .catch((e) => notify(errMsg(e)));

  const loadUsers = () =>
    http.get('/admin/users', { params: { q, role } })
      .then(({ data }) => setRows(data.users))
      .catch((e) => { notify(errMsg(e)); setRows([]); });

  const reloadAll = () => {
    loadHierarchy();
    loadUsers();
  };

  useEffect(() => {
    loadHierarchy();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const id = setTimeout(loadUsers, 200);
    return () => clearTimeout(id);
  }, [q, role]); // eslint-disable-line react-hooks/exhaustive-deps

  const changeUser = async (u, patch) => {
    try {
      await http.put(`/admin/users/${u.id}`, patch);
      notify(`Updated ${u.name}.`);
      reloadAll();
    } catch (e) {
      notify(errMsg(e));
    }
  };

  const assignPatientWorker = async (patientId, workerId) => {
    try {
      const { data } = await http.put(`/admin/assign-patient/${patientId}`, { workerId: workerId || '' });
      notify(
        data.healthWorker
          ? `Assigned to ${data.healthWorker.name}${data.doctor ? ` → ${data.doctor.name}` : ''}.`
          : 'Patient unassigned.'
      );
      reloadAll();
    } catch (e) {
      notify(errMsg(e));
    }
  };

  const assignWorkerDoctor = async (workerId, doctorId) => {
    try {
      const { data } = await http.put(`/admin/assign-worker/${workerId}`, { doctorId: doctorId || '' });
      notify(data.doctor ? `Health worker mapped to ${data.doctor.name}.` : 'Doctor mapping removed.');
      reloadAll();
    } catch (e) {
      notify(errMsg(e));
    }
  };

  const submitResetPassword = async (e, userId) => {
    e.preventDefault();
    if (newPw.trim().length < 6) return notify('Password must be at least 6 characters.');
    try {
      await http.put(`/admin/users/${userId}`, { newPassword: newPw.trim() });
      notify('Password updated and pending reset request resolved.');
      setResetId(null);
      setNewPw('');
      reloadAll();
    } catch (er) {
      notify(errMsg(er));
    }
  };

  const resolveRequest = async (reqId) => {
    try {
      await http.put(`/admin/requests/${reqId}`, { status: 'resolved', responseNote: 'Resolved by administrator' });
      notify('Request marked resolved.');
      loadHierarchy();
    } catch (e) {
      notify(errMsg(e));
    }
  };

  const doctors = hier?.doctors || [];
  const workers = hier?.workers || [];
  const patients = hier?.patients || [];
  const requests = hier?.requests || [];
  const unassignedPatients = patients.filter((p) => !p.assignedWorkerId);
  const unassignedWorkers = workers.filter((w) => !w.assignedDoctorId);

  return (
    <>
      <div className="pagehead">
        <h1>{t('navUsers')}</h1>
        <p className="muted">Manage accounts, assign patients → health workers → doctors, and resolve reset requests.</p>
      </div>

      <div className="tabs" role="tablist">
        <button className={tab === 'hierarchy' ? 'on' : ''} onClick={() => setTab('hierarchy')}>
          <GitBranch size={15} /> Care Hierarchy Map
        </button>
        <button className={tab === 'users' ? 'on' : ''} onClick={() => setTab('users')}>
          <Users size={15} /> All Users ({rows ? rows.length : '...'})
        </button>
        <button className={tab === 'requests' ? 'on' : ''} onClick={() => setTab('requests')}>
          <KeyRound size={15} /> Requests ({requests.length})
        </button>
      </div>

      {/* TAB 1: Hierarchy Map (Patients => Health Worker => Doctor) */}
      {tab === 'hierarchy' && (
        <>
          {!hier ? <p>{t('wait')}</p> : (
            <>
              <div className="panel tint" style={{ marginBottom: '1rem' }}>
                <strong>Care Chain: Patients → Health Worker → Doctor → Admin</strong>
                <p className="muted" style={{ margin: '.25rem 0 0', fontSize: '.9rem' }}>
                  Assign each doctor one health worker, and assign patients to a health worker so they automatically map to that worker&apos;s doctor.
                </p>
              </div>

              <div className="grid2" style={{ alignItems: 'start' }}>
                {doctors.map((doc) => {
                  const mappedWorker = workers.find((w) => w.assignedDoctorId === doc.id);
                  const mappedPatients = mappedWorker
                    ? patients.filter((p) => p.assignedWorkerId === mappedWorker.id)
                    : [];

                  return (
                    <div className="panel" key={doc.id}>
                      <div className="row" style={{ justifyContent: 'space-between', marginBottom: '.6rem' }}>
                        <div className="row" style={{ gap: '.5rem' }}>
                          <div className="icon-badge forest" style={{ width: 36, height: 36 }}><Stethoscope size={18} /></div>
                          <div>
                            <strong>{doc.name}</strong>
                            {doc.specialty && (
                              <div style={{ fontSize: '.8rem', color: '#005F73', fontWeight: 700 }}>{doc.specialty}</div>
                            )}
                            <div className="muted" style={{ fontSize: '.82rem' }}>{doc.facility || doc.village || 'Doctor'} · {doc.phone}</div>
                          </div>
                        </div>
                        <span className="chip ok">{mappedPatients.length} patients</span>
                      </div>

                      <label htmlFor={`dw-${doc.id}`} style={{ marginTop: '.4rem', fontSize: '.84rem' }}>Assigned Health Worker (1-to-1)</label>
                      <select
                        id={`dw-${doc.id}`}
                        value={mappedWorker?.id || ''}
                        onChange={(e) => {
                          if (e.target.value) assignWorkerDoctor(e.target.value, doc.id);
                          else if (mappedWorker) assignWorkerDoctor(mappedWorker.id, '');
                        }}
                      >
                        <option value="">— No health worker assigned —</option>
                        {workers.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.name} ({w.phone}){w.doctor && w.doctor.id !== doc.id ? ` [currently → ${w.doctor.name}]` : ''}
                          </option>
                        ))}
                      </select>

                      <div style={{ marginTop: '.75rem' }}>
                        <span className="muted" style={{ fontSize: '.78rem', fontWeight: 700 }}>PATIENTS UNDER THIS TEAM</span>
                        {!mappedWorker ? (
                          <p className="muted" style={{ margin: '.3rem 0 0', fontSize: '.88rem' }}>Assign a health worker first to link patients.</p>
                        ) : mappedPatients.length === 0 ? (
                          <p className="muted" style={{ margin: '.3rem 0 0', fontSize: '.88rem' }}>No patients assigned to {mappedWorker.name} yet.</p>
                        ) : (
                          mappedPatients.map((p) => (
                            <div className="dose" key={p.id} style={{ padding: '.45rem 0' }}>
                              <div>
                                <strong>{p.name}</strong>
                                <div className="muted" style={{ fontSize: '.82rem' }}>
                                  {p.village || '—'} · {p.phone}
                                  {p.condition ? ` · ${p.condition}` : ''}
                                </div>
                              </div>
                              <select
                                aria-label={`Reassign ${p.name}`}
                                style={{ maxWidth: 190 }}
                                value={p.assignedWorkerId}
                                onChange={(e) => assignPatientWorker(p.id, e.target.value)}
                              >
                                <option value="">Unassign</option>
                                {workers.map((w) => (
                                  <option key={w.id} value={w.id}>{w.name}</option>
                                ))}
                              </select>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {(unassignedPatients.length > 0 || unassignedWorkers.length > 0) && (
                <div className="grid2" style={{ marginTop: '1rem' }}>
                  {unassignedPatients.length > 0 && (
                    <div className="panel">
                      <h3 style={{ marginTop: 0 }}>Unassigned Patients ({unassignedPatients.length})</h3>
                      {unassignedPatients.map((p) => (
                        <div className="dose" key={p.id}>
                          <div>
                            <strong>{p.name}</strong>
                            <div className="muted" style={{ fontSize: '.84rem' }}>{p.village || '—'} · {p.phone}</div>
                          </div>
                          <select
                            aria-label={`Assign health worker for ${p.name}`}
                            style={{ maxWidth: 210 }}
                            value=""
                            onChange={(e) => assignPatientWorker(p.id, e.target.value)}
                          >
                            <option value="">Assign Health Worker…</option>
                            {workers.map((w) => (
                              <option key={w.id} value={w.id}>
                                {w.name}{w.doctor ? ` → ${w.doctor.name}` : ''}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  )}

                  {unassignedWorkers.length > 0 && (
                    <div className="panel">
                      <h3 style={{ marginTop: 0 }}>Unmapped Health Workers ({unassignedWorkers.length})</h3>
                      {unassignedWorkers.map((w) => (
                        <div className="dose" key={w.id}>
                          <div>
                            <strong>{w.name}</strong>
                            <div className="muted" style={{ fontSize: '.84rem' }}>{w.facility || w.village || '—'} · {w.phone}</div>
                          </div>
                          <select
                            aria-label={`Map doctor for ${w.name}`}
                            style={{ maxWidth: 210 }}
                            value=""
                            onChange={(e) => assignWorkerDoctor(w.id, e.target.value)}
                          >
                            <option value="">Map to Doctor…</option>
                            {doctors.map((d) => (
                              <option key={d.id} value={d.id}>{d.name}</option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* TAB 2: All Users Table */}
      {tab === 'users' && (
        <>
          <div className="row" style={{ marginBottom: '1rem' }}>
            <input
              style={{ maxWidth: 300 }}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t('searchPlaceholder')}
              aria-label={t('searchPlaceholder')}
            />
            <select
              style={{ maxWidth: 200 }}
              value={role}
              onChange={(e) => setRole(e.target.value)}
              aria-label={t('roleFilter')}
            >
              <option value="">{t('allRoles')}</option>
              {['patient', 'worker', 'doctor', 'admin'].map((r) => <option key={r} value={r}>{t('role_' + r)}</option>)}
            </select>
          </div>

          {rows === null ? <p>{t('wait')}</p> : (
            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    <th>{t('fullName')}</th>
                    <th>{t('username')}</th>
                    <th>{t('roleLbl')}</th>
                    <th>{t('mobile')}</th>
                    <th>Care Mapping</th>
                    <th>{t('colStatus')}</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <strong>{u.name}</strong>
                        <div className="muted" style={{ fontSize: '.8rem' }}>{u.village || u.facility || ''}</div>
                      </td>
                      <td>{u.username || '—'}</td>
                      <td>{t('role_' + u.role)}</td>
                      <td>{u.phone}</td>
                      <td>
                        {u.role === 'patient' && (
                          <div style={{ minWidth: 195 }}>
                            <select
                              aria-label={`Assign health worker for ${u.name}`}
                              value={u.assignedWorkerId || ''}
                              onChange={(e) => assignPatientWorker(u.id, e.target.value)}
                            >
                              <option value="">Unassigned</option>
                              {workers.map((w) => (
                                <option key={w.id} value={w.id}>{w.name}</option>
                              ))}
                            </select>
                            {u.doctor && (
                              <div className="muted" style={{ fontSize: '.78rem', marginTop: '.2rem' }}>
                                Doctor: {u.doctor.name}
                              </div>
                            )}
                          </div>
                        )}
                        {u.role === 'worker' && (
                          <select
                            aria-label={`Assign doctor for ${u.name}`}
                            style={{ minWidth: 185 }}
                            value={u.assignedDoctorId || ''}
                            onChange={(e) => assignWorkerDoctor(u.id, e.target.value)}
                          >
                            <option value="">Unmapped</option>
                            {doctors.map((d) => (
                              <option key={d.id} value={d.id}>{d.name}</option>
                            ))}
                          </select>
                        )}
                        {u.role === 'doctor' && (
                          <span className="muted" style={{ fontSize: '.86rem' }}>
                            {u.healthWorker ? `HW: ${u.healthWorker.name}` : 'No HW assigned'}
                          </span>
                        )}
                        {u.role === 'admin' && <span className="chip ok">System Admin</span>}
                      </td>
                      <td>
                        {u.active === false
                          ? <span className="chip warn">{t('disabled')}</span>
                          : u.verified === false
                            ? <span className="chip warn">{t('awaitingApproval')}</span>
                            : <span className="chip ok">{t('active')}</span>}
                      </td>
                      <td>
                        <div className="row" style={{ gap: '.35rem' }}>
                          {u.role !== 'patient' && u.role !== 'admin' && (
                            <button className="btn ghost small" onClick={() => changeUser(u, { verified: u.verified === false })}>
                              <UserCheck size={14} /> {u.verified === false ? t('approve') : t('revoke')}
                            </button>
                          )}
                          {u.role !== 'admin' && (
                            <button className="btn ghost small" onClick={() => changeUser(u, { active: u.active === false })}>
                              {u.active === false ? t('enable') : t('disable')}
                            </button>
                          )}
                          <button
                            className="btn ghost small"
                            onClick={() => { setResetId(resetId === u.id ? null : u.id); setNewPw(''); }}
                          >
                            <KeyRound size={14} /> Reset PW
                          </button>
                        </div>
                        {resetId === u.id && (
                          <form className="row" style={{ marginTop: '.45rem', gap: '.35rem' }} onSubmit={(e) => submitResetPassword(e, u.id)}>
                            <input
                              style={{ maxWidth: 160 }}
                              placeholder="New password"
                              value={newPw}
                              onChange={(e) => setNewPw(e.target.value)}
                            />
                            <button className="btn forest small" type="submit">Save</button>
                          </form>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* TAB 3: Pending Care & Password Reset Requests */}
      {tab === 'requests' && (
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>Pending Requests ({requests.length})</h2>
          {requests.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>No pending password reset or checkup requests.</p>
          ) : (
            requests.map((r) => (
              <div className="dose" key={r.id} style={{ flexDirection: 'column', alignItems: 'stretch', gap: '.5rem' }}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <span className={`chip ${r.type === 'password_reset' ? 'warn' : 'ok'}`} style={{ marginRight: '.5rem' }}>
                      {r.type === 'password_reset' ? 'Password Reset' : 'Checkup'}
                    </span>
                    <strong>{r.user?.name || 'User'}</strong>{' '}
                    <span className="muted">({r.user?.role} · {r.user?.phone})</span>
                    <div className="muted" style={{ fontSize: '.85rem', marginTop: '.2rem' }}>
                      {r.targetWorker ? `Assigned HW: ${r.targetWorker.name} (${r.targetWorker.phone}) · ` : ''}
                      {r.note || '—'}
                    </div>
                  </div>
                  <div className="row">
                    {r.type === 'password_reset' && r.user?.id && (
                      <button
                        className="btn forest small"
                        onClick={() => { setResetId(resetId === r.user.id ? null : r.user.id); setNewPw(''); }}
                      >
                        <KeyRound size={14} /> Reset Password
                      </button>
                    )}
                    <button className="btn ghost small" onClick={() => resolveRequest(r.id)}>
                      <CheckCircle2 size={14} /> Mark Resolved
                    </button>
                  </div>
                </div>
                {resetId === r.user?.id && (
                  <form className="row" style={{ gap: '.5rem' }} onSubmit={(e) => submitResetPassword(e, r.user.id)}>
                    <input
                      style={{ maxWidth: 240 }}
                      placeholder="New password (min 6 chars)"
                      value={newPw}
                      onChange={(e) => setNewPw(e.target.value)}
                    />
                    <button className="btn small" type="submit">Save New Password</button>
                    <button className="btn ghost small" type="button" onClick={() => setResetId(null)}>Cancel</button>
                  </form>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </>
  );
}
