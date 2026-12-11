import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ScanLine, Mic, Siren, Pill, FileText, Stethoscope, Sparkles,
  Activity, Building2, BookOpen, Check, MapPin, Phone, ArrowRight, HeartPulse, Droplets, Apple, Footprints,
  Users, CalendarCheck
} from 'lucide-react';
import { useApp, todayKey } from '../context/AppContext.jsx';
import { http, errMsg } from '../services/api.js';
import ListenButton from '../components/ListenButton.jsx';

export function todaysDoses(meds, doses) {
  const nowHM = new Date().toTimeString().slice(0, 5);
  return meds.flatMap((m) => m.times.map((time) => {
    const s = doses[`${m.id}|${todayKey()}|${time}`];
    return { med: m, time, status: s || (time < nowHM ? 'missed' : 'upcoming') };
  })).sort((a, b) => a.time.localeCompare(b.time));
}

export function timeOfDayKey(hm) {
  const hour = parseInt(String(hm || '08').split(':')[0], 10);
  if (hour < 12) return 'todMorning';
  if (hour < 16) return 'todAfternoon';
  if (hour < 20) return 'todEvening';
  return 'todNight';
}

export default function Dashboard() {
  const { t, meds, doses, markDose, documents, user, lang, langInfo, notify } = useApp();
  const list = todaysDoses(meds, doses);
  const taken = list.filter((d) => d.status === 'taken').length;
  const next = list.find((d) => d.status === 'upcoming') || list.find((d) => d.status === 'missed');
  const missed = list.filter((d) => d.status === 'missed').length;
  const tip = t('tip' + (new Date().getDate() % 4));
  const fromDoctor = documents.find((d) => d.fromDoctor);
  const pct = list.length > 0 ? Math.round((taken / list.length) * 100) : 0;

  const [recommendations, setRecommendations] = useState([]);
  const [adherenceScore, setAdherenceScore] = useState(null);
  const [careTeam, setCareTeam] = useState(user.careTeam || {});
  const [careReqs, setCareReqs] = useState([]);
  const [careVisits, setCareVisits] = useState([]);
  const [checkupDate, setCheckupDate] = useState('');
  const [checkupNote, setCheckupNote] = useState('');
  const [reqBusy, setReqBusy] = useState(false);

  const loadCare = () => {
    http.get('/care/my-team')
      .then(({ data }) => {
        setCareTeam(data.careTeam || {});
        setCareReqs(data.requests || []);
        setCareVisits(data.visits || []);
      })
      .catch(() => {});
  };

  useEffect(() => {
    http.get(`/recommendations?lang=${lang}`)
      .then(({ data }) => {
        setRecommendations(data.recommendations || []);
        setAdherenceScore(data.adherence);
      })
      .catch(() => {});
    loadCare();
  }, [lang]);

  const requestCheckup = async (e) => {
    e.preventDefault();
    setReqBusy(true);
    try {
      await http.post('/care/checkup-request', { preferredDate: checkupDate, note: checkupNote });
      notify('Checkup request sent to your health worker.');
      setCheckupDate('');
      setCheckupNote('');
      loadCare();
    } catch (er) {
      notify(errMsg(er));
    }
    setReqBusy(false);
  };

  return (
    <>
      {/* Welcome Banner (Deep Forest -> Royal -> Indigo gradient) */}
      <div className="panel hero-card" style={{ marginBottom: '1.1rem' }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <div className="row" style={{ gap: '.45rem', marginBottom: '.4rem' }}>
              <span className="chip" style={{ background: 'rgba(255,255,255,0.16)', color: '#FFFFFF' }}>
                <HeartPulse size={14} /> Swasthya Setu
              </span>
              {(user.village || user.district) && (
                <span className="chip" style={{ background: 'rgba(255,255,255,0.14)', color: '#D7EBE6' }}>
                  <MapPin size={13} /> {[user.village, user.district].filter(Boolean).join(', ')}
                </span>
              )}
            </div>
            <h1 style={{ margin: '0 0 .2rem' }}>{t('hello')}, {user.name.split(' ')[0]}!</h1>
            <p style={{ color: '#D7EBE6', margin: 0 }}>{t('dashSub')}</p>
          </div>

          {list.length > 0 && (
            <div style={{ background: 'rgba(255,255,255,0.12)', padding: '.75rem 1rem', borderRadius: '14px', minWidth: '215px' }}>
              <div className="row" style={{ justifyContent: 'space-between', fontSize: '.85rem', color: '#D7EBE6' }}>
                <span>{t('todaysProgress')}</span>
                <strong style={{ color: '#FFFFFF' }}>{pct}%</strong>
              </div>
              <div className="progress" style={{ background: 'rgba(255,255,255,0.2)', margin: '.4rem 0' }}>
                <i style={{ width: `${Math.max(4, pct)}%`, background: '#86EFAC' }} />
              </div>
              <div style={{ fontSize: '.82rem', color: '#FFFFFF', fontWeight: 700 }}>
                {t('dosesCompleted', { a: taken, b: list.length })}
              </div>
            </div>
          )}
        </div>

        {next && (
          <div
            className="row"
            style={{
              marginTop: '1rem',
              padding: '.8rem 1rem',
              borderRadius: '14px',
              background: '#FFFFFF',
              color: 'var(--indigo)',
              justifyContent: 'space-between'
            }}
          >
            <div className="row" style={{ gap: '.75rem' }}>
              <span className="time-pill">
                <span className="hm">{next.time}</span>
                <span className="tod">{t(timeOfDayKey(next.time))}</span>
              </span>
              <div>
                <div style={{ fontSize: '.78rem', color: next.status === 'missed' ? 'var(--maroon)' : 'var(--muted)', fontWeight: 700 }}>
                  {next.status === 'missed' ? t('st_missed').toUpperCase() : t('nextDose', { m: '' }).replace(':', '').trim()}
                </div>
                <strong style={{ fontSize: '1.05rem' }}>{next.med.name} {next.med.dose}</strong>
                {next.med.food && (
                  <span className="chip warn" style={{ marginLeft: '.5rem' }}>{t('food_' + next.med.food)}</span>
                )}
              </div>
            </div>
            <button className="btn ok small" onClick={() => markDose(next.med.id, next.time)}>
              <Check size={16} /> {t('markTaken')}
            </button>
          </div>
        )}
      </div>

      {/* 4 Compact KPI Stat Cards (mirrors Reference Image 2 Dashboard row) */}
      <div className="grid4" style={{ marginBottom: '1.1rem' }}>
        <div className="kpi-card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="muted" style={{ fontSize: '.84rem', fontWeight: 700 }}>{t('savedRecords')}</span>
            <FileText size={18} color="#043565" />
          </div>
          <p className="stat">{documents.length}</p>
        </div>
        <div className="kpi-card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="muted" style={{ fontSize: '.84rem', fontWeight: 700 }}>{t('medications')}</span>
            <Pill size={18} color="#002a22" />
          </div>
          <p className="stat">{next ? next.time : '—'}</p>
        </div>
        <div className="kpi-card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="muted" style={{ fontSize: '.84rem', fontWeight: 700 }}>{t('todaysDoses')}</span>
            <Check size={18} color="#002a22" />
          </div>
          <p className="stat">{taken}/{list.length}</p>
        </div>
        <div className="kpi-card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="muted" style={{ fontSize: '.84rem', fontWeight: 700 }}>{t('adherence')}</span>
            <Activity size={18} color="#44001a" />
          </div>
          <p className="stat">{adherenceScore != null ? `${adherenceScore}%` : `${pct}%`}</p>
        </div>
      </div>

      {fromDoctor && (
        <Link className="notice" style={{ textDecoration: 'none' }} to="/app/documents">
          <Stethoscope size={19} /> {t('newRx', { d: fromDoctor.author })}
        </Link>
      )}

      {/* Main 2-Column Bento: Core Services (Left) + Health Tips & AI Insights (Right) */}
      <div className="grid2" style={{ alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="grid2">
            <Link className="service-tile primary" to="/app/documents">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <div className="icon-badge light"><ScanLine size={24} /></div>
                <span className="chip" style={{ background: 'rgba(255,255,255,0.18)', color: '#FFFFFF' }}>
                  {t('handwritingMode')}
                </span>
              </div>
              <div>
                <h2 style={{ margin: '0 0 .25rem' }}>{t('scanTitle')}</h2>
                <p style={{ color: '#D7EBE6', margin: 0, fontSize: '.9rem' }}>{t('scanCardDesc')}</p>
              </div>
              <div className="row" style={{ justifyContent: 'space-between', color: '#FFFFFF', fontWeight: 700, fontSize: '.88rem' }}>
                <span>{t('documents')}</span>
                <ArrowRight size={18} />
              </div>
            </Link>

            <Link className="service-tile" to="/app/symptoms">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <div className="icon-badge accent"><Activity size={24} /></div>
                <span className="chip ok">{t('navSymptoms')}</span>
              </div>
              <div>
                <h2 style={{ margin: '0 0 .25rem' }}>{t('symptoms')}</h2>
                <p className="muted" style={{ margin: 0, fontSize: '.9rem' }}>{t('symptomsCardDesc')}</p>
              </div>
              <div className="row" style={{ justifyContent: 'space-between', color: 'var(--royal)', fontWeight: 700, fontSize: '.88rem' }}>
                <span>{t('checkSymptomsBtn')}</span>
                <ArrowRight size={18} />
              </div>
            </Link>
          </div>

          <div className="grid2">
            <Link className="panel interactive" to="/app/medications">
              <div className="row" style={{ justifyContent: 'space-between', marginBottom: '.5rem' }}>
                <div className="icon-badge forest"><Pill size={21} /></div>
                {missed > 0 && <span className="chip danger">{t('missedToday', { n: missed })}</span>}
              </div>
              <h3 style={{ margin: '0 0 .25rem' }}>{t('medications')}</h3>
              <p className="muted" style={{ margin: 0, fontSize: '.88rem' }}>
                {meds.length === 0 ? t('noMedsYet') : next ? t('nextDose', { m: `${next.med.name} (${next.time})` }) : t('noMoreToday')}
              </p>
            </Link>

            <Link className="panel interactive" to="/app/emergency">
              <div className="row" style={{ justifyContent: 'space-between', marginBottom: '.5rem' }}>
                <div className="icon-badge"><Building2 size={21} /></div>
                <span className="chip">24×7 PHC</span>
              </div>
              <h3 style={{ margin: '0 0 .25rem' }}>{t('phcLocator')}</h3>
              <p className="muted" style={{ margin: 0, fontSize: '.88rem' }}>{t('phcCardDesc')}</p>
            </Link>
          </div>

          <div className="grid2">
            <Link className="panel interactive" to="/app/voice">
              <div className="row">
                <div className="icon-badge accent"><Mic size={20} /></div>
                <div>
                  <strong>{t('voice')}</strong>
                  <div className="muted" style={{ fontSize: '.84rem' }}>{t('voiceCard')}</div>
                </div>
              </div>
            </Link>
            <Link className="panel interactive" to="/app/education">
              <div className="row">
                <div className="icon-badge forest"><BookOpen size={20} /></div>
                <div>
                  <strong>{t('education')}</strong>
                  <div className="muted" style={{ fontSize: '.84rem' }}>{t('immunizationCalc')}</div>
                </div>
              </div>
            </Link>
          </div>
        </div>

        {/* Right Column: Health Tips & AI Recommendations (mirrors Reference Image 2 right panel) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="panel">
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: '.75rem' }}>
              <h3 style={{ margin: 0 }}>{t('tipTitle')}</h3>
              <Link to="/app/education" style={{ fontSize: '.88rem', fontWeight: 700, textDecoration: 'none' }}>
                {t('education')} →
              </Link>
            </div>
            <div className="panel warm" style={{ marginBottom: '.8rem' }}>
              <p style={{ margin: '0 0 .65rem', fontWeight: 700 }} lang={lang}>{tip}</p>
              <ListenButton text={tip} langCode={langInfo.speech} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '.55rem' }}>
              <div className="row" style={{ padding: '.55rem .7rem', borderRadius: '12px', background: 'var(--paper)' }}>
                <div className="icon-badge" style={{ width: 36, height: 36 }}><Droplets size={18} /></div>
                <div style={{ flex: 1 }}>
                  <strong style={{ fontSize: '.9rem', display: 'block' }}>{t('tip0').split('.')[0]}</strong>
                </div>
              </div>
              <div className="row" style={{ padding: '.55rem .7rem', borderRadius: '12px', background: 'var(--paper)' }}>
                <div className="icon-badge forest" style={{ width: 36, height: 36 }}><Apple size={18} /></div>
                <div style={{ flex: 1 }}>
                  <strong style={{ fontSize: '.9rem', display: 'block' }}>{t('tip1').split('.')[0]}</strong>
                </div>
              </div>
              <div className="row" style={{ padding: '.55rem .7rem', borderRadius: '12px', background: 'var(--paper)' }}>
                <div className="icon-badge accent" style={{ width: 36, height: 36 }}><Footprints size={18} /></div>
                <div style={{ flex: 1 }}>
                  <strong style={{ fontSize: '.9rem', display: 'block' }}>{t('tip2').split('.')[0]}</strong>
                </div>
              </div>
            </div>
          </div>

          {recommendations.length > 0 && (
            <div className="panel tint">
              <div className="row" style={{ justifyContent: 'space-between', marginBottom: '.65rem' }}>
                <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '.45rem' }}>
                  <Sparkles size={18} color="#043565" /> {t('recommendations')}
                </h3>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '.55rem' }}>
                {recommendations.slice(0, 2).map((rec) => (
                  <div key={rec.id} style={{ background: '#FFFFFF', padding: '.75rem .9rem', borderRadius: '12px', border: '1px solid var(--line)' }}>
                    <strong style={{ fontSize: '.93rem' }}>{rec.title}</strong>
                    <p className="muted" style={{ margin: '.2rem 0 0', fontSize: '.86rem' }}>{rec.body}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Assigned Health Worker, Mapped Doctor & Regular Checkup Request */}
          <div className="panel">
            <h3 style={{ margin: '0 0 .65rem', display: 'flex', alignItems: 'center', gap: '.45rem' }}>
              <Users size={18} color="#002a22" /> My Care Team &amp; Regular Checkups
            </h3>
            {careTeam?.healthWorker ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '.6rem' }}>
                <div style={{ background: 'var(--paper)', padding: '.7rem .85rem', borderRadius: '12px', border: '1px solid var(--line)' }}>
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <div>
                      <span className="muted" style={{ fontSize: '.78rem', fontWeight: 700 }}>ASSIGNED HEALTH WORKER</span>
                      <div><strong>{careTeam.healthWorker.name}</strong></div>
                      <div className="muted" style={{ fontSize: '.84rem' }}>
                        {careTeam.healthWorker.facility || careTeam.healthWorker.village || 'PHC'} · {careTeam.healthWorker.phone}
                      </div>
                    </div>
                    <a className="btn forest small" href={`tel:${careTeam.healthWorker.phone}`}>
                      <Phone size={14} /> Call
                    </a>
                  </div>
                </div>

                {careTeam.doctor && (
                  <div style={{ background: 'var(--paper)', padding: '.7rem .85rem', borderRadius: '12px', border: '1px solid var(--line)' }}>
                    <span className="muted" style={{ fontSize: '.78rem', fontWeight: 700 }}>MAPPED DOCTOR</span>
                    <div><strong>{careTeam.doctor.name}</strong></div>
                    {careTeam.doctor.specialty && (
                      <div style={{ fontSize: '.82rem', color: '#005F73', fontWeight: 700 }}>{careTeam.doctor.specialty}</div>
                    )}
                    <div className="muted" style={{ fontSize: '.84rem' }}>
                      {careTeam.doctor.facility || 'Clinic'} · {careTeam.doctor.phone}
                    </div>
                  </div>
                )}
                {careTeam.assignmentReason && (
                  <p className="muted" style={{ margin: 0, fontSize: '.83rem' }}>
                    {careTeam.assignmentReason}
                  </p>
                )}

                <form onSubmit={requestCheckup} style={{ marginTop: '.25rem' }}>
                  <label htmlFor="ckd" style={{ marginTop: 0, fontSize: '.86rem' }}>Request Regular Checkup (Preferred Date)</label>
                  <div className="row" style={{ gap: '.45rem' }}>
                    <input id="ckd" type="date" style={{ flex: 1 }} value={checkupDate} onChange={(e) => setCheckupDate(e.target.value)} />
                    <input style={{ flex: 2 }} placeholder="Reason / symptoms (optional)" value={checkupNote} onChange={(e) => setCheckupNote(e.target.value)} />
                    <button className="btn small" type="submit" disabled={reqBusy}>
                      <CalendarCheck size={14} /> {reqBusy ? t('wait') : 'Request'}
                    </button>
                  </div>
                </form>

                {careReqs.length > 0 && (
                  <div style={{ marginTop: '.35rem' }}>
                    <span className="muted" style={{ fontSize: '.78rem', fontWeight: 700 }}>RECENT REQUESTS</span>
                    {careReqs.slice(0, 3).map((r) => (
                      <div key={r.id} className="dose" style={{ padding: '.45rem 0' }}>
                        <div style={{ fontSize: '.85rem' }}>
                          <strong>{r.type === 'checkup' ? 'Checkup' : 'Password Help'}</strong>
                          {r.preferredDate ? ` · ${r.preferredDate}` : ''}
                          {r.note ? <div className="muted">{r.note}</div> : null}
                        </div>
                        <span className={`chip ${r.status === 'pending' ? 'warn' : 'ok'}`}>{r.status}</span>
                      </div>
                    ))}
                  </div>
                )}

                {careVisits.length > 0 && (
                  <div style={{ marginTop: '.35rem' }}>
                    <span className="muted" style={{ fontSize: '.78rem', fontWeight: 700 }}>RECENT CHECKUP VISITS</span>
                    {careVisits.slice(0, 3).map((v) => (
                      <div key={v.id} className="dose" style={{ padding: '.45rem 0' }}>
                        <div style={{ fontSize: '.85rem' }}>
                          <strong>{v.date}</strong>
                          {v.bp ? ` · BP ${v.bp}` : ''}
                          {v.sugar ? ` · Sugar ${v.sugar}` : ''}
                          {v.weight ? ` · ${v.weight} kg` : ''}
                          {v.notes ? <div className="muted">{v.notes}</div> : null}
                        </div>
                        {v.nextVisit && <span className="chip ok">Next: {v.nextVisit}</span>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <p className="muted" style={{ margin: 0, fontSize: '.9rem' }}>
                No health worker is assigned to your account yet. Please contact an administrator to assign your health worker and doctor.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Emergency 108 SOS Card (#44001a) */}
      <div className="sos" style={{ marginTop: '1.25rem' }}>
        <div>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '.5rem' }}>
            <Siren size={24} /> {t('emergency')} · 108
          </h2>
          <p style={{ margin: '.2rem 0 0', color: '#F7E5EC', fontSize: '.92rem' }}>{t('emergencyHelpSub')}</p>
        </div>
        <div className="row" style={{ gap: '.6rem' }}>
          <a className="btn light" href="tel:108"><Phone size={18} /> {t('call108Short')}</a>
          <Link className="btn ghost" style={{ background: 'rgba(255,255,255,0.12)', color: '#FFFFFF', borderColor: 'rgba(255,255,255,0.4)' }} to="/app/emergency">
            {t('phcLocator')}
          </Link>
        </div>
      </div>
    </>
  );
}
