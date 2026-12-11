import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ScanLine, Mic, Siren, Pill, FileText, Stethoscope, Sparkles, Activity, Building2, ChevronRight, PenTool } from 'lucide-react';
import { useApp, todayKey } from '../context/AppContext.jsx';
import { http } from '../services/api.js';

export function todaysDoses(meds, doses) {
  const nowHM = new Date().toTimeString().slice(0, 5);
  return meds.flatMap((m) => m.times.map((time) => {
    const s = doses[`${m.id}|${todayKey()}|${time}`];
    return { med: m, time, status: s || (time < nowHM ? 'missed' : 'upcoming') };
  })).sort((a, b) => a.time.localeCompare(b.time));
}

export default function Dashboard() {
  const { t, meds, doses, documents, user, lang } = useApp();
  const list = todaysDoses(meds, doses);
  const next = list.find((d) => d.status === 'upcoming');
  const missed = list.filter((d) => d.status === 'missed').length;
  const tip = t('tip' + (new Date().getDate() % 4));
  const fromDoctor = documents.find((d) => d.fromDoctor);

  const [recommendations, setRecommendations] = useState([]);
  const [adherenceScore, setAdherenceScore] = useState(null);

  useEffect(() => {
    http.get(`/recommendations?lang=${lang}`)
      .then(({ data }) => {
        setRecommendations(data.recommendations || []);
        setAdherenceScore(data.adherence);
      })
      .catch(() => {});
  }, [lang]);

  return (
    <>
      <div className="pagehead">
        <h1>{t('hello')}, {user.name.split(' ')[0]}</h1>
        <p className="muted">{t('dashSub')}</p>
      </div>

      {fromDoctor && (
        <Link className="notice" style={{ textDecoration: 'none', color: 'inherit', marginBottom: '1rem' }} to="/app/documents">
          <Stethoscope size={18} /> {t('newRx', { d: fromDoctor.author })}
        </Link>
      )}

      {/* AI Recommendation Engine Banner */}
      {recommendations.length > 0 && (
        <div className="panel" style={{ background: 'linear-gradient(135deg, #F0F9FF 0%, #E0F2FE 100%)', borderColor: '#BAE6FD', marginBottom: '1.25rem' }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#0369A1' }}>
              <Sparkles size={20} color="#0284C7" /> {t('recommendations')}
            </h3>
            {adherenceScore != null && (
              <span className={`chip ${adherenceScore >= 80 ? 'ok' : 'warn'}`}>
                Adherence: {adherenceScore}%
              </span>
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginTop: '0.75rem' }}>
            {recommendations.slice(0, 2).map((rec) => (
              <div key={rec.id} style={{ background: '#FFFFFF', padding: '0.75rem 1rem', borderRadius: '6px', border: '1px solid #CBD5E1' }}>
                <strong style={{ fontSize: '0.95rem', color: '#1E293B' }}>{rec.title}</strong>
                <p className="muted" style={{ margin: '0.25rem 0 0', fontSize: '0.85rem' }}>
                  {rec.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4 Core Action Cards */}
      <div className="grid2">
        {/* Handwriting OCR & Scan Card */}
        <Link
          className="panel"
          style={{ textDecoration: 'none', color: 'inherit', background: 'var(--deep)' }}
          to="/app/documents"
        >
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <ScanLine color="#B3CFE5" size={28} />
            <span className="chip" style={{ background: 'rgba(255,255,255,0.15)', color: '#FFFFFF' }}>Handwriting AI</span>
          </div>
          <h2 style={{ color: 'var(--paper)', margin: '0.75rem 0 0.25rem' }}>{t('scanTitle')}</h2>
          <p style={{ color: 'var(--mist)', margin: 0, fontSize: '0.9rem' }}>Read cursive doctor prescriptions & lab reports</p>
        </Link>

        {/* Symptoms Checker Card */}
        <Link
          className="panel"
          style={{ textDecoration: 'none', color: 'inherit' }}
          to="/app/symptoms"
        >
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <Activity color="#4A7FA7" size={28} />
            <span className="chip ok">Clinical Triage</span>
          </div>
          <h2 style={{ margin: '0.75rem 0 0.25rem' }}>{t('symptoms')}</h2>
          <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>Identify symptoms, home relief & red flags</p>
        </Link>

        {/* Medications Card */}
        <div className="panel">
          <Pill color="#4A7FA7" size={28} />
          <h2 style={{ margin: '0.75rem 0 0.25rem' }}>{t('medications')}</h2>
          {meds.length === 0 ? (
            <p className="muted">{t('noMedsYet')}</p>
          ) : (
            <>
              <p className="stat" style={{ fontSize: '1.75rem', margin: '0.25rem 0' }}>{next ? next.time : '—'}</p>
              <p style={{ margin: 0, fontSize: '0.9rem' }}>{next ? t('nextDose', { m: `${next.med.name} ${next.med.dose}` }) : t('noMoreToday')}</p>
              {missed > 0 && <span className="chip warn" style={{ marginTop: '0.4rem' }}>{t('missedToday', { n: missed })}</span>}
            </>
          )}
          <div style={{ marginTop: '.8rem' }}>
            <Link className="btn ghost small" to="/app/medications">{t('openSchedule')}</Link>
          </div>
        </div>

        {/* Hospital & PHC Locator Card */}
        <div className="panel">
          <Building2 color="#4A7FA7" size={28} />
          <h2 style={{ margin: '0.75rem 0 0.25rem' }}>{t('phcLocator')}</h2>
          <p className="muted" style={{ fontSize: '0.9rem' }}>Find 24x7 Emergency PHCs, CHCs, and Civil Hospitals nearby</p>
          <div style={{ marginTop: '.8rem' }}>
            <Link className="btn ghost small" to="/app/emergency">View Hospitals</Link>
          </div>
        </div>
      </div>

      {/* Health Tip Banner */}
      <div className="panel tint" style={{ marginTop: '1rem' }}>
        <h3>{t('tipTitle')}</h3>
        <p style={{ margin: 0 }}>{tip}</p>
      </div>

      {/* Emergency Button */}
      <Link className="btn danger" style={{ marginTop: '1rem', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }} to="/app/emergency">
        <Siren size={18} /> {t('emergency')} - Call 108
      </Link>
    </>
  );
}
