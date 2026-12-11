import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, Users, ScanLine, AlertTriangle, ArrowRight, Stethoscope, KeyRound, CalendarCheck } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { http, errMsg } from '../services/api.js';

export default function WorkerHome() {
  const { t, user, notify } = useApp();
  const [patients, setPatients] = useState([]);
  const [due, setDue] = useState([]);
  const [requests, setRequests] = useState([]);
  const [resetId, setResetId] = useState(null);
  const [newPw, setNewPw] = useState('');

  const loadAll = () => {
    if (user.verified === false) return;
    Promise.all([http.get('/patients'), http.get('/visits/due'), http.get('/care/requests')])
      .then(([p, d, r]) => {
        setPatients(p.data.patients);
        setDue(d.data.due);
        setRequests(r.data.requests || []);
      })
      .catch((e) => notify(errMsg(e)));
  };

  useEffect(() => {
    loadAll();
  }, [user.verified]); // eslint-disable-line react-hooks/exhaustive-deps

  const low = patients.filter((p) => p.adherence != null && p.adherence < 70);
  const pendingReqs = requests.filter((r) => r.status === 'pending' || r.status === 'scheduled');
  const mappedDoctor = user.careTeam?.doctor;

  const updateReq = async (id, status) => {
    try {
      await http.put(`/care/requests/${id}`, { status });
      notify(`Request marked as ${status}.`);
      loadAll();
    } catch (e) {
      notify(errMsg(e));
    }
  };

  const resetPatientPassword = async (e, patientId) => {
    e.preventDefault();
    if (newPw.trim().length < 6) return notify('Password must be at least 6 characters.');
    try {
      const { data } = await http.post(`/care/patients/${patientId}/reset-password`, { newPassword: newPw.trim() });
      notify(data.message);
      setResetId(null);
      setNewPw('');
      loadAll();
    } catch (err) {
      notify(errMsg(err));
    }
  };

  return (
    <>
      <div className="pagehead">
        <h1>{t('hello')}, {user.name.split(' ')[0]}</h1>
        <p className="muted">{t('workerSub')}</p>
      </div>
      {user.verified === false && <div className="notice warn"><AlertTriangle size={18} /> {t('awaitingApprovalLong')}</div>}

      {mappedDoctor && (
        <div className="panel tint" style={{ marginBottom: '1rem' }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <div className="row" style={{ gap: '.65rem' }}>
              <div className="icon-badge forest" style={{ width: 38, height: 38 }}><Stethoscope size={19} /></div>
              <div>
                <span className="muted" style={{ fontSize: '.78rem', fontWeight: 700 }}>MAPPED DOCTOR</span>
                <div><strong>{mappedDoctor.name}</strong> {mappedDoctor.facility ? `· ${mappedDoctor.facility}` : ''}</div>
              </div>
            </div>
            <span className="chip ok">{mappedDoctor.phone}</span>
          </div>
        </div>
      )}

      <div className="grid2">
        <div className="service-tile">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <div className="icon-badge"><Users size={22} /></div>
            <span className="chip">{t('role_worker')}</span>
          </div>
          <div>
            <p className="stat">{patients.length}</p>
            <p className="muted" style={{ margin: 0 }}>Assigned {t('patients')}</p>
          </div>
          <div><Link className="btn ghost small" to="/app/patients">{t('openList')}</Link></div>
        </div>

        <div className="service-tile">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <div className="icon-badge accent"><ClipboardList size={22} /></div>
            {due.length > 0 && <span className="chip warn">{due.length}</span>}
          </div>
          <div>
            <p className="stat">{due.length}</p>
            <p className="muted" style={{ margin: 0 }}>{t('followUpsDue')}</p>
          </div>
          <div><Link className="btn ghost small" to="/app/visits">{t('recordVisit')}</Link></div>
        </div>
      </div>

      {/* Patient Requests: Forgot Password & Regular Checkups */}
      <div className="panel" style={{ marginTop: '1.1rem' }}>
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: '.5rem' }}>
          <h2 style={{ margin: 0 }}>Patient Requests (Checkups &amp; Password Help)</h2>
          {pendingReqs.length > 0 && <span className="chip warn">{pendingReqs.length} open</span>}
        </div>
        {pendingReqs.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>No pending checkup or password reset requests from your assigned patients.</p>
        ) : (
          pendingReqs.map((r) => (
            <div className="dose" key={r.id} style={{ flexDirection: 'column', alignItems: 'stretch', gap: '.5rem' }}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <div>
                  <span className={`chip ${r.type === 'password_reset' ? 'danger' : 'ok'}`} style={{ marginRight: '.5rem' }}>
                    {r.type === 'password_reset' ? <><KeyRound size={12} /> Forgot Password</> : <><CalendarCheck size={12} /> Checkup</>}
                  </span>
                  <strong>{r.user?.name}</strong> <span className="muted">({r.user?.phone})</span>
                  <div className="muted" style={{ fontSize: '.86rem', marginTop: '.2rem' }}>
                    {r.preferredDate ? `Preferred: ${r.preferredDate} · ` : ''}{r.note || '—'}
                  </div>
                </div>
                <div className="row">
                  {r.type === 'password_reset' && r.user?.id && (
                    <button
                      type="button"
                      className="btn forest small"
                      onClick={() => { setResetId(resetId === r.user.id ? null : r.user.id); setNewPw(''); }}
                    >
                      <KeyRound size={14} /> Reset Password
                    </button>
                  )}
                  {r.type === 'checkup' && r.status === 'pending' && (
                    <button type="button" className="btn ghost small" onClick={() => updateReq(r.id, 'scheduled')}>
                      Schedule
                    </button>
                  )}
                  {r.type === 'checkup' && (
                    <button type="button" className="btn ok small" onClick={() => updateReq(r.id, 'completed')}>
                      Complete
                    </button>
                  )}
                </div>
              </div>
              {resetId === r.user?.id && (
                <form className="row" style={{ gap: '.5rem', marginTop: '.25rem' }} onSubmit={(e) => resetPatientPassword(e, r.user.id)}>
                  <input
                    style={{ maxWidth: 260 }}
                    type="text"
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

      <div className="grid2" style={{ marginTop: '1.1rem' }}>
        <div className="panel">
          <h2>{t('followUpsDue')}</h2>
          {due.length === 0 ? <p className="muted">{t('nothingDue')}</p> : due.map((d) => (
            <div className="dose" key={d.patient.id}>
              <div>
                <strong>{d.patient.name}</strong>
                <div className="muted" style={{ fontSize: '.88rem' }}>{d.patient.village} · {d.nextVisit}</div>
              </div>
              <div className="row">
                {d.overdue && <span className="chip danger">{t('overdue')}</span>}
                <Link className="btn ghost small" to="/app/visits" state={{ patientId: d.patient.id }}>{t('recordVisit')}</Link>
              </div>
            </div>
          ))}
        </div>

        <div className="panel">
          <h2>{t('needsAttention')}</h2>
          {low.length === 0 ? <p className="muted">{t('allGood')}</p> : low.map((p) => (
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

      <Link className="service-tile primary" style={{ marginTop: '1.1rem' }} to="/app/documents">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div className="row">
            <div className="icon-badge light"><ScanLine size={22} /></div>
            <div>
              <h3 style={{ margin: 0 }}>{t('explainDoc')}</h3>
              <p style={{ margin: '.2rem 0 0', color: '#D7EFEA', fontSize: '.92rem' }}>{t('explainDocSub')}</p>
            </div>
          </div>
          <ArrowRight size={20} />
        </div>
      </Link>
    </>
  );
}
