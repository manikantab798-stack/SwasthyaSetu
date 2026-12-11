import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Upload, Camera, Trash2, FileText, CalendarPlus, Save, RefreshCw, AlertTriangle,
  Eye, Sparkles, PenTool, Key, Sliders, ZoomIn, ZoomOut, RotateCw, CheckCircle2, Edit3
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { LANGS } from '../i18n.js';
import { http, errMsg } from '../services/api.js';
import {
  readDocument, readHandwritingDocument, fileOk, isPdf, renderForAI,
  preprocessForHandwriting, loadSampleFile, loadBitmap
} from '../services/ocr.js';
import { analyzeDocument, explainDocument } from '../services/nlp.js';
import ListenButton from '../components/ListenButton.jsx';

const TYPE_KEY = { Prescription: 'tPrescription', 'Discharge summary': 'tDischarge', 'Medical report': 'tReport', Unknown: 'tUnknown' };
const OCR_LANGS = [['eng', 'English'], ['eng+hin', 'English + हिन्दी'], ['eng+tel', 'English + తెలుగు'], ['eng+tam', 'English + தமிழ்']];
const confClass = (c) => (c >= 75 ? 'ok' : c >= 55 ? 'mid' : 'warn');

export default function Documents() {
  const { t, lang, langInfo, documents, addDocument, removeDocument, addMeds, notify, user, requestAiConsent } = useApp();
  const [provider, setProvider] = useState('none');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiTick, setAiTick] = useState(0);

  // Vision AI Key & Settings
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('user_gemini_key') || '');
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [handwritingMode, setHandwritingMode] = useState(true);

  // Image enhancement controls
  const [contrast, setContrast] = useState(1.35);
  const [brightness, setBrightness] = useState(5);
  const [binarize, setBinarize] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [showEnhancer, setShowEnhancer] = useState(false);
  const canvasRef = useRef(null);

  useEffect(() => {
    http.get('/ocr/config').then((r) => setProvider(r.data.provider)).catch(() => setProvider('none'));
  }, []);

  const aiOk = ['openai', 'gemini', 'claude'].includes(provider) || !!apiKey;
  const staff = user.role !== 'patient';
  const input = useRef();
  const camera = useRef();
  const [forcedType, setForcedType] = useState('auto');
  const [ocrLang, setOcrLang] = useState('eng');
  const [drag, setDrag] = useState(false);
  const [stage, setStage] = useState(null);
  const [err, setErr] = useState('');
  const [cur, setCur] = useState(null);
  const [text, setText] = useState('');
  const [analysis, setAnalysis] = useState(null);

  useEffect(() => () => {
    if (cur?.previewUrl && cur.previewUrl.startsWith('blob:')) URL.revokeObjectURL(cur.previewUrl);
  }, [cur]);

  const docType = forcedType === 'auto' ? analysis?.docType : forcedType;
  const view = useMemo(() => (analysis ? explainDocument(analysis, lang) : null), [analysis, lang]);
  const [aiTr, setAiTr] = useState({});

  // Render enhanced canvas when filters change
  useEffect(() => {
    if (!cur?.file || cur.isPdf || !canvasRef.current) return;
    loadBitmap(cur.file).then((bmp) => {
      const c = preprocessForHandwriting(bmp, bmp.width, bmp.height, { contrast, brightness, binarize });
      const target = canvasRef.current;
      target.width = c.width;
      target.height = c.height;
      const ctx = target.getContext('2d');
      ctx.drawImage(c, 0, 0);
    }).catch(() => {});
  }, [cur?.file, contrast, brightness, binarize]);

  // Free-text advice AI translation
  useEffect(() => {
    if (!view || lang === 'en' || !user.consent?.ai) return undefined;
    const lines = [...view.advice.filter((a) => !a.text).map((a) => a.original), ...(view.followUp && !view.followUp.text ? [view.followUp.original] : [])].filter((l) => !aiTr[`${lang}::${l}`]);
    if (!lines.length) return undefined;
    let live = true;
    http.post('/assistant/translate', { lines, lang }).then(({ data }) => {
      if (live) setAiTr((o) => ({ ...o, ...Object.fromEntries(lines.map((l, i) => [`${lang}::${l}`, data.translations[i]])) }));
    }).catch(() => {});
    return () => { live = false; };
  }, [view, lang, user.consent?.ai, aiTick]);

  const saveApiKey = (k) => {
    setApiKey(k);
    if (k) localStorage.setItem('user_gemini_key', k);
    else localStorage.removeItem('user_gemini_key');
    setShowKeyModal(false);
    notify(t('keySaved'));
  };

  const handleFile = async (file) => {
    setErr('');
    if (!fileOk(file)) return setErr(t('fileBad'));
    setCur(null); setAnalysis(null); setText('');
    setStage({ stage: 'prepare', value: 0.1 });

    try {
      let r;
      if (handwritingMode) {
        try {
          r = await readHandwritingDocument(file, { apiKey, lang, onProgress: setStage });
        } catch (err) {
          if (err.response?.data?.code !== 'AI_CONSENT_REQUIRED') throw err;
          if (await requestAiConsent()) r = await readHandwritingDocument(file, { apiKey, lang, onProgress: setStage });
          else r = await readDocument(file, { langs: ocrLang, onProgress: setStage });
        }
      } else {
        r = await readDocument(file, { langs: ocrLang, onProgress: setStage });
      }

      const rawText = r.text || '';
      setText(rawText);
      const parsedAnalysis = r.analysis || analyzeDocument(rawText);
      setAnalysis(parsedAnalysis);
      setCur({
        file,
        name: file.name,
        previewUrl: r.previewUrl || URL.createObjectURL(file),
        isPdf: isPdf(file),
        confidence: r.confidence,
        method: r.analysis ? 'ai' : r.method,
        aiUnverified: r.unverified || 0,
        aiProvider: r.provider,
        pages: r.pages || 1,
        savedId: null
      });
    } catch (e) {
      console.error(e);
      setErr(t('readFailed'));
    }
    setStage(null);
  };

  const loadDoctorSample = async () => {
    try {
      setStage({ stage: 'prepare', value: 0.2 });
      const file = await loadSampleFile('hand_pres.jpg');
      setHandwritingMode(true);
      await handleFile(file);
    } catch (e) {
      notify(`Could not load sample: ${e.message}`);
      setStage(null);
    }
  };

  const pick = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) handleFile(f); };
  const onDrop = (e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f); };

  const save = async () => {
    const type = ['Prescription', 'Discharge summary', 'Medical report'].includes(docType) ? docType : 'Medical report';
    const msg = await addDocument({ type, name: cur.name, text, file: cur.file, ocrConfidence: cur.confidence, ocrMethod: cur.method });
    if (msg) return notify(msg);
    setCur({ ...cur, savedId: true });
    notify(t('savedOk'));
  };

  const schedule = async () => {
    const list = analysis.medicines.filter((m) => m.times?.length).map((m) => ({
      name: m.name,
      dose: m.dose,
      times: m.times,
      days: m.days,
      food: m.food === 'with' ? null : m.food
    }));
    if (!list.length) return notify(t('noMeds'));
    const msg = await addMeds(list);
    notify(msg || t('scheduleAdded', { n: list.length }));
  };

  const openSaved = async (d) => {
    setErr(''); setStage(null);
    let previewUrl = null;
    if (d.hasFile && d.mimeType.startsWith('image/')) {
      try {
        const r = await http.get(`/documents/${d.id}/file`, { responseType: 'blob' });
        previewUrl = URL.createObjectURL(r.data);
      } catch (e) { notify(errMsg(e)); }
    }
    setText(d.text || '');
    setAnalysis(analyzeDocument(d.text || ''));
    setCur({
      file: null,
      name: d.name,
      previewUrl,
      isPdf: d.mimeType === 'application/pdf',
      confidence: d.ocrConfidence,
      method: d.ocrMethod,
      pages: 1,
      savedId: d.id,
      fromDoctor: d.fromDoctor
    });
    setForcedType('auto');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openOriginal = async (d) => {
    try {
      const r = await http.get(`/documents/${d.id}/file`, { responseType: 'blob' });
      window.open(URL.createObjectURL(r.data), '_blank', 'noopener');
    } catch (e) { notify(errMsg(e)); }
  };

  return (
    <>
      <div className="pagehead">
        <h1>{t('scanTitle')}</h1>
        <p className="muted">{t('scanSub')}</p>
      </div>

      {/* Control Toolbar */}
      <div className="panel" style={{ marginBottom: '1rem', background: '#F8FAFC' }}>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div className="row" style={{ gap: '0.75rem' }}>
            <button
              className={`btn ${handwritingMode ? '' : 'ghost'} small`}
              onClick={() => setHandwritingMode(!handwritingMode)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
            >
              <PenTool size={16} /> {t('handwritingMode')} {handwritingMode ? '✓' : ''}
            </button>
            <button
              className="btn ghost small"
              onClick={loadDoctorSample}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', borderColor: '#4A7FA7' }}
            >
              <CheckCircle2 size={16} color="#4A7FA7" /> {t('trySampleHandwriting')}
            </button>
          </div>

          <div className="row" style={{ gap: '0.5rem' }}>
            <button
              className="btn ghost small"
              onClick={() => setShowKeyModal(true)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
              title="Configure Google Gemini Vision API key"
            >
              <Key size={16} /> {apiKey ? 'AI Key Set' : t('visionAiKey')}
            </button>
            {cur && !cur.isPdf && (
              <button
                className={`btn ${showEnhancer ? '' : 'ghost'} small`}
                onClick={() => setShowEnhancer(!showEnhancer)}
              >
                <Sliders size={16} /> {t('enhanceImage')}
              </button>
            )}
          </div>
        </div>

        {/* AI Key Modal */}
        {showKeyModal && (
          <div className="overlay" role="dialog" aria-modal="true">
            <div className="modal" style={{ maxWidth: '480px' }}>
              <h2>Configure Gemini Vision AI Key</h2>
              <p className="muted" style={{ fontSize: '0.9rem' }}>
                Enter your Google Gemini API key (Free tier from Google AI Studio). It powers multimodal vision reading for doctor handwriting and rural dialect translation.
              </p>
              <input
                type="password"
                placeholder="AIzaSy..."
                defaultValue={apiKey}
                id="keyInput"
                style={{ width: '100%', marginBottom: '1rem' }}
              />
              <div className="row" style={{ justifyContent: 'flex-end', gap: '0.5rem' }}>
                <button className="btn ghost" onClick={() => setShowKeyModal(false)}>Cancel</button>
                <button
                  className="btn"
                  onClick={() => saveApiKey(document.getElementById('keyInput').value.trim())}
                >
                  Save Key
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Main Dropzone Panel */}
      <div className="panel">
        <div className="grid2" style={{ marginBottom: '1rem' }}>
          <div>
            <label htmlFor="dt" style={{ marginTop: 0 }}>{t('docTypeLbl')}</label>
            <select id="dt" value={forcedType} onChange={(e) => setForcedType(e.target.value)}>
              <option value="auto">{t('autoDetect')}</option>
              {['Prescription', 'Discharge summary', 'Medical report'].map((k) => (
                <option key={k} value={k}>{t(TYPE_KEY[k])}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="ol" style={{ marginTop: 0 }}>{t('docLangLbl')}</label>
            <select id="ol" value={ocrLang} onChange={(e) => setOcrLang(e.target.value)}>
              {OCR_LANGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
        </div>

        <div
          className={`dropzone${drag ? ' over' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={onDrop}
        >
          <Upload size={32} aria-hidden />
          <p style={{ margin: '.5rem 0' }}>{t('dropHint')}</p>
          <div className="row" style={{ justifyContent: 'center' }}>
            <button className="btn" onClick={() => input.current.click()} disabled={!!stage}>
              <Upload size={18} /> {t('chooseFile')}
            </button>
            <button className="btn ghost" onClick={() => camera.current.click()} disabled={!!stage}>
              <Camera size={18} /> {t('takePhoto')}
            </button>
          </div>
          <input
            ref={input}
            type="file"
            hidden
            accept="image/jpeg,image/png,image/webp,application/pdf,.pdf"
            onChange={pick}
            aria-label={t('chooseFile')}
          />
          <input
            ref={camera}
            type="file"
            hidden
            accept="image/*"
            capture="environment"
            onChange={pick}
            aria-label={t('takePhoto')}
          />
          <p className="muted" style={{ margin: '.75rem 0 0', fontSize: '.9rem' }}>{t('photoTips')}</p>
        </div>

        {stage && (
          <div style={{ marginTop: '1rem' }} aria-live="polite">
            <strong>{stage.stage === 'prepare' ? t('stagePrepare') : t('stageRead')}</strong>
            <div
              className="progress"
              role="progressbar"
              aria-valuenow={Math.round(stage.value * 100)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <i style={{ width: Math.max(5, stage.value * 100) + '%' }} />
            </div>
            <p className="muted" style={{ margin: 0, fontSize: '.9rem' }}>{t('stageFirst')}</p>
          </div>
        )}
        {err && <p className="err" role="alert" style={{ marginTop: '1rem' }}>{err}</p>}
      </div>

      {/* Side-by-Side Verification Studio */}
      {cur && analysis && view && (
        <div style={{ marginTop: '1.25rem' }}>
          <div className="row" style={{ marginBottom: '.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <span className="chip">{t(TYPE_KEY[docType] || 'tUnknown')}</span>
            <span className="chip ok">{cur.method?.toUpperCase()}</span>
            {cur.confidence != null && (
              <span className={`chip ${confClass(cur.confidence)}`}>
                {t('confidenceLbl')}: {cur.confidence}%
              </span>
            )}
            <span className="muted">{cur.name}</span>
            {cur.fromDoctor && <span className="chip ok">{t('fromDoctor')}</span>}
          </div>

          <div className="notice">
            <AlertTriangle size={18} /> {t('checkNumbers')}
          </div>

          {/* Image Studio Controls */}
          {showEnhancer && !cur.isPdf && (
            <div className="panel tint" style={{ marginTop: '1rem', marginBottom: '1rem' }}>
              <h4>Handwriting Image Studio Controls</h4>
              <div className="grid2" style={{ gap: '1rem', alignItems: 'center' }}>
                <div>
                  <label style={{ fontSize: '0.85rem' }}>Contrast: {contrast}x</label>
                  <input
                    type="range"
                    min="1"
                    max="2.5"
                    step="0.1"
                    value={contrast}
                    onChange={(e) => setContrast(parseFloat(e.target.value))}
                    style={{ width: '100%' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.85rem' }}>Brightness: {brightness}</label>
                  <input
                    type="range"
                    min="-30"
                    max="30"
                    step="5"
                    value={brightness}
                    onChange={(e) => setBrightness(parseInt(e.target.value, 10))}
                    style={{ width: '100%' }}
                  />
                </div>
              </div>
              <div className="row" style={{ marginTop: '0.75rem', gap: '1rem' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={binarize}
                    onChange={(e) => setBinarize(e.target.checked)}
                  />
                  <span>{t('highContrast')}</span>
                </label>
                <button className="btn ghost small" onClick={() => setZoom(Math.min(zoom + 0.25, 2.5))}>
                  <ZoomIn size={14} /> Zoom In
                </button>
                <button className="btn ghost small" onClick={() => setZoom(Math.max(zoom - 0.25, 0.75))}>
                  <ZoomOut size={14} /> Zoom Out
                </button>
              </div>
            </div>
          )}

          {/* 2-Column Side-by-Side Review */}
          <div className="grid2" style={{ marginTop: '1rem', alignItems: 'start' }}>
            {/* Left Column: Image Viewer */}
            <div className="panel" style={{ overflow: 'hidden' }}>
              <h3>Prescription Document</h3>
              <div style={{ overflow: 'auto', maxHeight: '550px', border: '1px solid #E2E8F0', borderRadius: '8px' }}>
                {cur.previewUrl && (
                  <div style={{ transform: `scale(${zoom})`, transformOrigin: 'top left', transition: 'transform 0.2s ease' }}>
                    {showEnhancer ? (
                      <canvas ref={canvasRef} style={{ maxWidth: '100%', height: 'auto', display: 'block' }} />
                    ) : (
                      <img className="preview" src={cur.previewUrl} alt={cur.name} style={{ width: '100%', display: 'block' }} />
                    )}
                  </div>
                )}
              </div>
              {cur.isPdf && <p className="muted"><FileText size={18} /> PDF · {cur.pages} pages</p>}

              <h4 style={{ marginTop: '1.25rem' }}>{t('extractedLbl')}</h4>
              <textarea
                className="mono"
                rows={6}
                value={text}
                onChange={(e) => setText(e.target.value)}
                aria-label={t('extractedLbl')}
              />
              <div style={{ marginTop: '.75rem' }}>
                <button className="btn ghost small" onClick={() => setAnalysis(analyzeDocument(text))}>
                  <RefreshCw size={16} /> {t('reanalyze')}
                </button>
              </div>
            </div>

            {/* Right Column: Localized Clinical Explanation */}
            <div className="panel tint" lang={lang} aria-live="polite">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <h2 style={{ margin: 0 }}>{langInfo.native}</h2>
                {view.speak && <ListenButton text={view.speak} langCode={langInfo.speech} />}
              </div>

              {Object.keys(view.details).length > 0 && (
                <div style={{ background: '#FFFFFF', padding: '0.6rem 0.8rem', borderRadius: '6px', margin: '.75rem 0', border: '1px solid #CBD5E1' }}>
                  <p className="muted" style={{ margin: 0, fontSize: '.9rem' }}>
                    {view.details.patient && <>{t('patientLbl')}: <b>{view.details.patient}</b> · </>}
                    {view.details.age && <>{t('ageLbl')}: <b>{view.details.age}</b> · </>}
                    {view.details.date && <>{t('dateLbl')}: <b>{view.details.date}</b> · </>}
                    {view.details.doctor && <>{t('doctorLbl')}: <b>{view.details.doctor}</b></>}
                  </p>
                </div>
              )}

              {view.conditions.length > 0 && (
                <Section title={t('conditionLbl')}>
                  {view.conditions.map((c) => <p key={c.key} style={{ margin: '0.2rem 0' }}>{c.text}</p>)}
                </Section>
              )}

              {/* Medicines Cards with Badges */}
              {(view.medicines.length > 0 || docType === 'Prescription') && (
                <Section title={t('medsLbl')}>
                  {view.medicines.length === 0 && <p>{t('noMeds')}</p>}
                  {view.medicines.map((m, i) => (
                    <div className="medcard" key={i} style={{ marginBottom: '0.6rem', borderLeft: '4px solid #4A7FA7' }}>
                      <div className="row" style={{ justifyContent: 'space-between' }}>
                        <p style={{ margin: 0, fontSize: '1.05rem' }}><b>{m.text}</b></p>
                        {m.med.food && (
                          <span className="chip" style={{ fontSize: '0.8rem' }}>
                            {m.med.food === 'after' ? 'After Food / खाने के बाद' : 'Before Food / खाली पेट'}
                          </span>
                        )}
                      </div>
                      {m.purpose && (
                        <p className="muted" style={{ margin: '.3rem 0 0', fontSize: '.9rem' }}>
                          <b>{t('forWhat')}:</b> {m.purpose}
                        </p>
                      )}
                      {m.missingFreq && (
                        <p className="err" style={{ margin: '.2rem 0 0', fontSize: '.85rem' }}>
                          {t('noFreq')}
                        </p>
                      )}
                    </div>
                  ))}
                </Section>
              )}

              {view.labs.length > 0 && (
                <Section title={t('labsLbl')}>
                  <div className="tablewrap">
                    <table>
                      <thead>
                        <tr>
                          <th>{t('colTest')}</th><th>{t('colValue')}</th><th>{t('colRange')}</th><th>{t('colStatus')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {view.labs.map((x, i) => (
                          <tr key={i}>
                            <td>{x.name}</td>
                            <td>{x.value == null ? '?' : x.value} {x.unit}</td>
                            <td>{x.range || '—'}</td>
                            <td>
                              <span className={`chip ${x.status === 'normal' ? 'ok' : 'warn'}`}>
                                {x.statusLabel}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Section>
              )}

              {view.advice.length > 0 && (
                <Section title={t('adviceLbl')}>
                  <ul>
                    {view.advice.filter((a) => a.text || aiTr[`${lang}::${a.original}`]).map((a, i) => (
                      <li key={i}>{a.text || aiTr[`${lang}::${a.original}`]}</li>
                    ))}
                  </ul>
                </Section>
              )}

              {view.followUp && (
                <Section title={t('followLbl')}>
                  <p>{view.followUp.text || aiTr[`${lang}::${view.followUp.original}`] || view.followUp.original}</p>
                </Section>
              )}

              {/* Action Buttons */}
              <div className="row" style={{ marginTop: '1.25rem', gap: '0.75rem' }}>
                {!staff && analysis.medicines.length > 0 && (
                  <button className="btn" onClick={schedule}>
                    <CalendarPlus size={18} /> {t('addSchedule')}
                  </button>
                )}
                {!staff && (
                  <button className="btn ghost" onClick={save} disabled={!cur.file || cur.savedId}>
                    <Save size={18} /> {cur.savedId ? t('savedOk') : t('saveRecord')}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Saved Records List */}
      {!staff && <h2 style={{ marginTop: '2rem' }}>{t('savedRecords')}</h2>}
      {!staff && (documents.length === 0 ? (
        <div className="panel"><p style={{ margin: 0 }}>{t('noRecords')}</p></div>
      ) : (
        <div className="panel">
          {documents.map((d) => (
            <div className="dose" key={d.id}>
              <div className="row">
                <FileText color="#4A7FA7" />
                <div>
                  <strong>{d.name}</strong>
                  <div className="muted">
                    {t(TYPE_KEY[d.type] || 'tUnknown')} · {new Date(d.createdAt).toLocaleDateString()}
                    {d.ocrConfidence != null ? ` · ${d.ocrConfidence}%` : ''}
                    {d.fromDoctor ? ` · ${t('fromDoctor')}` : ''}
                  </div>
                </div>
              </div>
              <div className="row">
                <button className="btn ghost small" onClick={() => openSaved(d)}>
                  <Eye size={16} /> {t('open')}
                </button>
                {d.hasFile && (
                  <button className="btn ghost small" onClick={() => openOriginal(d)}>
                    {t('viewOriginal')}
                  </button>
                )}
                <button className="btn ghost small" onClick={() => removeDocument(d.id)} aria-label={`${t('remove')} ${d.name}`}>
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      ))}
    </>
  );
}

function Section({ title, children }) {
  return <div className="rsec"><h3>{title}</h3>{children}</div>;
}
