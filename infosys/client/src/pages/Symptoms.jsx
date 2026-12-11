import { useState, useEffect } from 'react';
import { Search, Mic, AlertCircle, AlertTriangle, CheckCircle, Phone, Stethoscope, ChevronRight, Activity } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { http, errMsg } from '../services/api.js';
import { useListen, speechSupport } from '../services/speech.js';
import ListenButton from '../components/ListenButton.jsx';

export default function Symptoms() {
  const { t, lang, langInfo, notify } = useApp();
  const [symptoms, setSymptoms] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [query, setQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [triageResult, setTriageResult] = useState(null);
  const [busy, setBusy] = useState(false);

  // Voice speech-to-text for symptoms
  const { start: startListen, stop: stopListen, listening } = useListen(langInfo.speech, (text) => {
    setQuery(text);
    runTriage(null, text);
  });

  useEffect(() => {
    http.get(`/symptoms?lang=${lang}`)
      .then(({ data }) => setSymptoms(data.symptoms || []))
      .catch((e) => notify(errMsg(e)));
  }, [lang, notify]);

  const toggleSymptom = (id) => {
    const next = selectedIds.includes(id)
      ? selectedIds.filter((x) => x !== id)
      : [...selectedIds, id];
    setSelectedIds(next);
    if (next.length > 0) runTriage(next, null);
    else setTriageResult(null);
  };

  const runTriage = async (ids = selectedIds, customQuery = query) => {
    setBusy(true);
    try {
      const payload = { lang };
      if (ids && ids.length) payload.symptomIds = ids;
      else if (customQuery && customQuery.trim()) payload.query = customQuery.trim();

      const { data } = await http.post('/symptoms/triage', payload);
      setTriageResult(data);
    } catch (e) {
      notify(errMsg(e));
    }
    setBusy(false);
  };

  const categories = [
    { id: 'all', label: 'All Symptoms' },
    { id: 'fever', label: 'Fever' },
    { id: 'respiratory', label: 'Cough / Cold' },
    { id: 'digestive', label: 'Stomach / Loose Motions' },
    { id: 'dental', label: 'Dental & Gums' },
    { id: 'maternal', label: 'Pregnancy' },
    { id: 'emergency', label: 'Emergency Red Flags' }
  ];

  const filtered = symptoms.filter((s) => {
    const matchCat = filterCategory === 'all' || s.category === filterCategory;
    const matchQuery = !query.trim() ||
      s.title.toLowerCase().includes(query.toLowerCase()) ||
      s.description.toLowerCase().includes(query.toLowerCase());
    return matchCat && matchQuery;
  });

  const getSeverityBadge = (sev) => {
    if (sev === 'emergency') return <span className="chip warn" style={{ background: '#FEE2E2', color: '#991B1B' }}>🚨 EMERGENCY</span>;
    if (sev === 'moderate') return <span className="chip mid">Moderate / Visit PHC</span>;
    return <span className="chip ok">Mild / Home Care</span>;
  };

  return (
    <>
      <div className="pagehead">
        <h1>{t('symptoms')}</h1>
        <p className="muted">{t('symptomsSub')}</p>
      </div>

      {/* Search & Voice Input */}
      <div className="panel" style={{ marginBottom: '1.25rem' }}>
        <form
          className="row"
          onSubmit={(e) => { e.preventDefault(); runTriage(); }}
          style={{ gap: '0.5rem', flexWrap: 'wrap' }}
        >
          <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
            <Search size={18} style={{ position: 'absolute', left: 12, top: 12, color: '#94A3B8' }} />
            <input
              style={{ width: '100%', paddingLeft: '2.5rem' }}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search or describe symptoms (e.g. fever, toothache, cough)..."
            />
          </div>

          {speechSupport.stt && (
            <button
              type="button"
              className={`btn ${listening ? 'danger' : 'ghost'}`}
              onClick={listening ? stopListen : startListen}
              title="Speak symptoms"
            >
              <Mic size={18} /> {listening ? 'Listening…' : 'Speak'}
            </button>
          )}

          <button type="submit" className="btn" disabled={busy}>
            Check Symptoms
          </button>
        </form>

        {/* Category Pills */}
        <div className="tabs" style={{ marginTop: '1rem', marginBottom: 0 }}>
          {categories.map((c) => (
            <button
              key={c.id}
              className={filterCategory === c.id ? 'on' : ''}
              onClick={() => setFilterCategory(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Grid: Symptoms Selector on Left, Triage Assessment on Right */}
      <div className="grid2" style={{ alignItems: 'start' }}>
        {/* Left Column: Symptoms List */}
        <div>
          <h3 style={{ marginTop: 0 }}>Select or Tap Symptoms</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {filtered.map((s) => {
              const active = selectedIds.includes(s.id);
              return (
                <div
                  key={s.id}
                  className={`panel ${active ? 'tint' : ''}`}
                  onClick={() => toggleSymptom(s.id)}
                  style={{
                    cursor: 'pointer',
                    border: active ? '2px solid #4A7FA7' : '1px solid #E2E8F0',
                    transition: 'all 0.2s ease',
                    boxShadow: active ? '0 4px 12px rgba(74, 127, 167, 0.15)' : 'none'
                  }}
                >
                  <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ flex: 1 }}>
                      <div className="row" style={{ gap: '0.5rem', alignItems: 'center' }}>
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() => {}}
                          style={{ pointerEvents: 'none' }}
                        />
                        <strong style={{ fontSize: '1.05rem' }}>{s.title}</strong>
                      </div>
                      <p className="muted" style={{ margin: '0.4rem 0 0', fontSize: '0.9rem' }}>
                        {s.description}
                      </p>
                    </div>
                    {getSeverityBadge(s.severity)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Triage Assessment & Hospital Guidance */}
        <div className="panel tint" style={{ position: 'sticky', top: '1rem' }} aria-live="polite">
          {busy && <p>Evaluating symptoms with clinical protocol…</p>}

          {!triageResult && !busy && (
            <div style={{ textAlign: 'center', padding: '2rem 1rem' }}>
              <Activity size={48} color="#94A3B8" style={{ marginBottom: '1rem' }} />
              <h4>No Symptoms Selected</h4>
              <p className="muted">Tap one or more symptoms on the left, or speak your symptoms into the microphone.</p>
            </div>
          )}

          {triageResult && !busy && (
            <div>
              {/* Severity Banner */}
              <div
                style={{
                  padding: '1rem',
                  borderRadius: '8px',
                  background: triageResult.severity === 'emergency' ? '#FEE2E2' : triageResult.severity === 'moderate' ? '#FEF3C7' : '#DCFCE7',
                  border: `1px solid ${triageResult.severity === 'emergency' ? '#EF4444' : triageResult.severity === 'moderate' ? '#F59E0B' : '#10B981'}`,
                  marginBottom: '1rem'
                }}
              >
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <div className="row" style={{ gap: '0.5rem', alignItems: 'center' }}>
                    {triageResult.severity === 'emergency' ? (
                      <AlertTriangle size={24} color="#DC2626" />
                    ) : (
                      <CheckCircle size={24} color="#059669" />
                    )}
                    <h3 style={{ margin: 0, textTransform: 'capitalize' }}>
                      {triageResult.severity === 'emergency' ? '🚨 EMERGENCY CARE NEEDED' : `${triageResult.severity} Care Level`}
                    </h3>
                  </div>
                  {triageResult.severity === 'emergency' && (
                    <a className="btn danger small" href="tel:108" style={{ textDecoration: 'none' }}>
                      <Phone size={14} /> Call 108
                    </a>
                  )}
                </div>
              </div>

              {/* Matched Details */}
              {triageResult.matched.map((m) => (
                <div key={m.id} style={{ marginBottom: '1.25rem', paddingBottom: '1rem', borderBottom: '1px solid #CBD5E1' }}>
                  <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ margin: 0 }}>{m.title}</h3>
                    <ListenButton text={`${m.title}. ${m.causes}. ${m.homeCare.join('. ')}. ${m.doctorAdvice}`} langCode={langInfo.speech} />
                  </div>

                  <p style={{ margin: '0.5rem 0 0', fontSize: '0.95rem' }}>
                    <b>Possible Causes:</b> {m.causes}
                  </p>

                  <h4 style={{ margin: '0.75rem 0 0.25rem' }}>Step-by-Step Home Relief</h4>
                  <ul style={{ margin: '0.25rem 0', paddingLeft: '1.25rem' }}>
                    {m.homeCare.map((step, i) => (
                      <li key={i} style={{ marginBottom: '0.2rem' }}>{step}</li>
                    ))}
                  </ul>

                  <h4 style={{ margin: '0.75rem 0 0.25rem', color: '#B91C1C' }}>
                    Warning Signs (Go to Hospital if):
                  </h4>
                  <ul style={{ margin: '0.25rem 0', paddingLeft: '1.25rem', color: '#991B1B' }}>
                    {m.redFlags.map((flag, i) => (
                      <li key={i} style={{ marginBottom: '0.2rem' }}>{flag}</li>
                    ))}
                  </ul>

                  <div style={{ marginTop: '0.75rem', background: '#F1F5F9', padding: '0.6rem 0.8rem', borderRadius: '6px' }}>
                    <p style={{ margin: 0, fontSize: '0.9rem' }}>
                      <Stethoscope size={16} style={{ display: 'inline', verticalAlign: '-3px', marginRight: '4px' }} />
                      <b>Doctor / PHC Guidance:</b> {m.doctorAdvice}
                    </p>
                  </div>
                </div>
              ))}

              <p className="muted" style={{ fontSize: '0.8rem', margin: '0.5rem 0 0' }}>
                {triageResult.disclaimer}
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
