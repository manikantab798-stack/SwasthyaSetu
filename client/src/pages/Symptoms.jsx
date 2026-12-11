import { useState, useEffect, useRef, useCallback } from 'react';
import { Search, Mic, AlertTriangle, CheckCircle, Phone, Stethoscope, Activity, Square } from 'lucide-react';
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
  const lastModeRef = useRef(null); // { type: 'ids', ids } | { type: 'query', query }

  const runTriage = useCallback(async (ids = selectedIds, customQuery = query, targetLang = lang) => {
    setBusy(true);
    try {
      const payload = { lang: targetLang };
      if (ids && ids.length) {
        payload.symptomIds = ids;
        lastModeRef.current = { type: 'ids', ids };
      } else if (customQuery && customQuery.trim()) {
        payload.query = customQuery.trim();
        lastModeRef.current = { type: 'query', query: customQuery.trim() };
      } else {
        lastModeRef.current = null;
      }

      const { data } = await http.post('/symptoms/triage', payload);
      if (!lastModeRef.current && data?.matched?.length) {
        lastModeRef.current = { type: 'ids', ids: data.matched.map((m) => m.id) };
      }
      setTriageResult(data);
    } catch (e) {
      notify(errMsg(e));
    }
    setBusy(false);
  }, [lang, notify, query, selectedIds]);

  const { start: startListen, stop: stopListen, listening, interim, error: micError, clearError } = useListen(langInfo.speech, (text) => {
    setQuery(text);
    setSelectedIds([]);
    runTriage([], text);
  });

  useEffect(() => {
    http.get(`/symptoms?lang=${lang}`)
      .then(({ data }) => setSymptoms(data.symptoms || []))
      .catch((e) => notify(errMsg(e)));
  }, [lang, notify]);

  // Re-translate active triage care answer whenever the user switches language
  useEffect(() => {
    const mode = lastModeRef.current;
    if (!mode) return;
    const payload = { lang };
    if (mode.type === 'ids' && mode.ids.length) payload.symptomIds = mode.ids;
    else if (mode.type === 'query' && mode.query) payload.query = mode.query;
    else return;

    let live = true;
    http.post('/symptoms/triage', payload)
      .then(({ data }) => { if (live) setTriageResult(data); })
      .catch(() => {});
    return () => { live = false; };
  }, [lang]);

  const toggleSymptom = (id) => {
    const next = selectedIds.includes(id)
      ? selectedIds.filter((x) => x !== id)
      : [...selectedIds, id];
    setSelectedIds(next);
    if (next.length > 0) runTriage(next, null);
    else {
      lastModeRef.current = null;
      setTriageResult(null);
    }
  };

  const categories = [
    { id: 'all', label: t('catAll') },
    { id: 'fever', label: `🌡️ ${t('catFever')}` },
    { id: 'respiratory', label: `🫁 ${t('catResp')}` },
    { id: 'digestive', label: `🩺 ${t('catDigestive')}` },
    { id: 'dental', label: `🦷 ${t('catDental')}` },
    { id: 'maternal', label: `🤰 ${t('catMaternal')}` },
    { id: 'emergency', label: `🚨 ${t('catEmergency')}` },
  ];

  const filtered = symptoms.filter((s) => {
    const matchCat = filterCategory === 'all' || s.category === filterCategory;
    const matchQuery = !query.trim() ||
      s.title.toLowerCase().includes(query.toLowerCase()) ||
      s.description.toLowerCase().includes(query.toLowerCase());
    return matchCat && matchQuery;
  });

  const getSeverityBadge = (sev) => {
    if (sev === 'emergency') return <span className="chip danger">{t('sevEmergencyBadge')}</span>;
    if (sev === 'moderate') return <span className="chip mid">{t('sevModerateBadge')}</span>;
    return <span className="chip ok">{t('sevMildBadge')}</span>;
  };

  const getCareLevelHeading = (sev) => {
    if (sev === 'emergency') return t('triageEmergencyTitle');
    if (sev === 'moderate') return t('triageModerateTitle');
    return t('triageMildTitle');
  };

  return (
    <>
      <div className="pagehead">
        <h1>{t('symptoms')}</h1>
        <p className="muted">{t('symptomsSub')}</p>
      </div>

      <div className="panel" style={{ marginBottom: '1.25rem' }}>
        <form className="row" onSubmit={(e) => { e.preventDefault(); setSelectedIds([]); runTriage([], query); }} style={{ gap: '.6rem' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
            <Search size={18} style={{ position: 'absolute', left: 13, top: 14, color: 'var(--muted)' }} />
            <input
              style={{ width: '100%', paddingLeft: '2.6rem' }}
              value={listening && interim ? interim : query}
              onChange={(e) => { if (!listening) setQuery(e.target.value); }}
              placeholder={t('searchSymptomsPh')}
              aria-label={t('searchSymptomsPh')}
            />
          </div>

          {speechSupport.stt && (
            <button
              type="button"
              className={`btn ${listening ? 'danger' : 'accent'}`}
              onClick={() => { clearError(); listening ? stopListen() : startListen(); }}
              title={t('speakSymptoms')}
            >
              {listening ? <Square size={17} /> : <Mic size={18} />}
              {listening ? t('listening') : t('speakSymptoms')}
            </button>
          )}

          <button type="submit" className="btn" disabled={busy}>
            {t('checkSymptomsBtn')}
          </button>
        </form>

        {micError && (
          <p className="err" role="alert" style={{ marginTop: '.6rem', marginBottom: 0, fontSize: '.88rem' }}>
            {micError === 'not-allowed' || micError === 'service-not-allowed' ? t('micErr_not_allowed')
              : micError === 'no-speech' ? t('micErr_no_speech')
                : micError === 'audio-capture' ? t('micErr_audio_capture')
                  : t('micErr_generic')}
          </p>
        )}

        <div className="tabs" style={{ marginTop: '1rem', marginBottom: 0 }}>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              className={filterCategory === c.id ? 'on' : ''}
              onClick={() => setFilterCategory(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid2" style={{ alignItems: 'start' }}>
        <div>
          <h3 style={{ marginTop: 0, marginBottom: '.75rem' }}>{t('tapSymptoms')}</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '.7rem' }}>
            {filtered.map((s) => {
              const active = selectedIds.includes(s.id);
              return (
                <div
                  key={s.id}
                  role="button"
                  tabIndex={0}
                  className={`panel ${active ? 'tint' : ''}`}
                  onClick={() => toggleSymptom(s.id)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSymptom(s.id); } }}
                  style={{
                    cursor: 'pointer',
                    border: active ? '2px solid var(--primary)' : '1px solid var(--line)',
                    boxShadow: active ? 'var(--shadow-md)' : 'var(--shadow-sm)',
                    padding: '1rem'
                  }}
                >
                  <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div style={{ flex: 1 }}>
                      <div className="row" style={{ gap: '.55rem', alignItems: 'center' }}>
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() => {}}
                          style={{ pointerEvents: 'none', width: 'auto', minHeight: 0, accentColor: 'var(--primary)' }}
                        />
                        <strong style={{ fontSize: '1.05rem' }}>{s.title}</strong>
                      </div>
                      <p className="muted" style={{ margin: '.35rem 0 0', fontSize: '.9rem' }}>{s.description}</p>
                    </div>
                    {getSeverityBadge(s.severity)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="panel tint" lang={lang} style={{ position: 'sticky', top: '5.2rem' }} aria-live="polite">
          {busy && <p>{t('thinking')}</p>}

          {!triageResult && !busy && (
            <div style={{ textAlign: 'center', padding: '2.25rem 1rem' }}>
              <div className="icon-badge" style={{ margin: '0 auto 1rem', width: 58, height: 58 }}>
                <Activity size={28} />
              </div>
              <h3>{t('symptoms')}</h3>
              <p className="muted" style={{ margin: '0 auto' }}>{t('noSymptomsSel')}</p>
            </div>
          )}

          {triageResult && !busy && (
            <div>
              <div
                style={{
                  padding: '1rem',
                  borderRadius: '14px',
                  background: triageResult.severity === 'emergency' ? 'var(--danger-soft)' : triageResult.severity === 'moderate' ? 'var(--warn-soft)' : 'var(--ok-soft)',
                  border: `1.5px solid ${triageResult.severity === 'emergency' ? 'var(--danger)' : triageResult.severity === 'moderate' ? '#F59E0B' : 'var(--ok)'}`,
                  marginBottom: '1rem'
                }}
              >
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <div className="row" style={{ gap: '.5rem', alignItems: 'center' }}>
                    {triageResult.severity === 'emergency'
                      ? <AlertTriangle size={24} color="#C81E1E" />
                      : <CheckCircle size={24} color="#157F4D" />}
                    <h3 style={{ margin: 0 }}>
                      {getCareLevelHeading(triageResult.severity)}
                    </h3>
                  </div>
                  {triageResult.severity === 'emergency' && (
                    <a className="btn danger small" href="tel:108">
                      <Phone size={15} /> {t('call108Short')}
                    </a>
                  )}
                </div>
              </div>

              {triageResult.matched.map((m) => (
                <div key={m.id} style={{ background: '#FFFFFF', padding: '1rem', borderRadius: '14px', border: '1px solid var(--line)', marginBottom: '1rem' }}>
                  <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: '.5rem' }}>
                    <h3 style={{ margin: 0 }}>{m.title}</h3>
                    <ListenButton text={`${m.title}. ${m.causes}. ${m.homeCare.join('. ')}. ${m.doctorAdvice}`} langCode={langInfo.speech} />
                  </div>

                  <p style={{ margin: '.4rem 0', fontSize: '.94rem' }}>
                    <b>{t('possibleCauses')}:</b> {m.causes}
                  </p>

                  <h4 style={{ margin: '.75rem 0 .25rem', color: 'var(--primary-dark)' }}>{t('homeRelief')}</h4>
                  <ul style={{ margin: '.25rem 0', paddingLeft: '1.25rem' }}>
                    {m.homeCare.map((step, i) => <li key={i} style={{ marginBottom: '.25rem' }}>{step}</li>)}
                  </ul>

                  <div style={{ marginTop: '.75rem', background: 'var(--danger-soft)', padding: '.75rem .9rem', borderRadius: '10px', border: '1px solid #FECACA' }}>
                    <h4 style={{ margin: '0 0 .3rem', color: '#991B1B' }}>{t('redFlagsTitle')}:</h4>
                    <ul style={{ margin: 0, paddingLeft: '1.2rem', color: '#7F1D1D' }}>
                      {m.redFlags.map((flag, i) => <li key={i} style={{ marginBottom: '.2rem' }}>{flag}</li>)}
                    </ul>
                  </div>

                  <div style={{ marginTop: '.75rem', background: 'var(--surface-tint)', padding: '.7rem .9rem', borderRadius: '10px' }}>
                    <p style={{ margin: 0, fontSize: '.92rem' }}>
                      <Stethoscope size={16} style={{ display: 'inline', verticalAlign: '-3px', marginRight: '5px' }} />
                      <b>{t('doctorGuidance')}:</b> {m.doctorAdvice}
                    </p>
                  </div>
                </div>
              ))}

              <p className="muted" style={{ fontSize: '.82rem', margin: 0 }}>{triageResult.disclaimer}</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
