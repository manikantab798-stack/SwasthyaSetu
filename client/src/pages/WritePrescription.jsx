import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Plus, Trash2, Send } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { http, errMsg } from '../services/api.js';
import { analyzeDocument, explainDocument } from '../services/nlp.js';
import PatientPicker from '../components/PatientPicker.jsx';

const FREQS = ['OD', 'BD', 'TDS', 'QID', 'HS', 'SOS', '1-0-1', '1-1-1', '0-0-1', '1-0-0', '0-1-0'];
const blank = () => ({ form: 'Tab', name: '', dose: '', freq: 'BD', food: 'after', days: '5' });

export default function WritePrescription() {
  const { t, notify, user } = useApp();
  const loc = useLocation();
  const [patient, setPatient] = useState(null);
  const [current, setCurrent] = useState([]);
  const [dx, setDx] = useState('');
  const [meds, setMeds] = useState([blank()]);
  const [advice, setAdvice] = useState('');
  const [fu, setFu] = useState('');
  const [addToSchedule, setAddToSchedule] = useState(true);
  const [sent, setSent] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (loc.state?.patientId) http.get(`/patients/${loc.state.patientId}/overview`).then(({ data }) => { setPatient(data.patient); setCurrent(data.medications); }).catch(() => {}); }, [loc.state]);
  const pick = async (p) => {
    setPatient(p); setSent(null);
    if (p) { try { setCurrent((await http.get(`/patients/${p.id}/overview`)).data.medications); } catch { setCurrent([]); } } else setCurrent([]);
  };
  const upd = (i, k, v) => setMeds(meds.map((m, j) => (j === i ? { ...m, [k]: v } : m)));
  const fqLabel = (c) => (/^[A-Z]+$/.test(c) ? `${c} · ${t('fq_' + c)}` : `${c} · ${t('fq_pat')}`);

  const submit = async (e) => {
    e.preventDefault();
    if (!patient) return notify(t('choosePatient'));
    setBusy(true);
    try {
      const { data } = await http.post('/prescriptions', {
        patientId: patient.id, diagnosis: dx, medicines: meds, followUpDays: fu ? Number(fu) : undefined,
        advice: advice.split('\n').map((x) => x.trim()).filter(Boolean),
        addToSchedule,
      });
      setSent({ patient, text: data.text });
      setMeds([blank()]); setDx(''); setAdvice(''); setFu('');
      notify(t('rxSent', { n: patient.name }));
    } catch (er) { notify(errMsg(er)); }
    setBusy(false);
  };
  const preview = sent ? explainDocument(analyzeDocument(sent.text), sent.patient.language) : null;

  return (
    <>
      <div className="pagehead"><h1>{t('navPrescribe')}</h1><p className="muted">{t('prescribeSub')}</p></div>
      {user.verified === false && <div className="notice warn">{t('awaitingApprovalLong')}</div>}
      <form className="panel" onSubmit={submit}>
        <label style={{ marginTop: 0 }}>{t('patientLbl')}</label><PatientPicker value={patient} onPick={pick} />
        {current.length > 0 && <p className="muted" style={{ marginTop: '.6rem' }}><b>{t('currentMeds')}:</b> {current.map((m) => `${m.name} ${m.dose}`).join(', ')}</p>}
        <label htmlFor="dx">{t('diagnosis')}</label><input id="dx" value={dx} onChange={(e) => setDx(e.target.value)} placeholder="Hypertension, Type 2 Diabetes" />
        <h3 style={{ marginTop: '1.2rem' }}>{t('medicines')}</h3>
        {meds.map((m, i) => (
          <div className="medcard" key={i}>
            <div className="grid2">
              <div><label>{t('medForm')}</label><select value={m.form} onChange={(e) => upd(i, 'form', e.target.value)}>{['Tab', 'Cap', 'Syp', 'Inj', 'Oint'].map((x) => <option key={x}>{x}</option>)}</select></div>
              <div><label>{t('medName')}</label><input value={m.name} onChange={(e) => upd(i, 'name', e.target.value)} /></div>
              <div><label>{t('dose')}</label><input placeholder="500 mg" value={m.dose} onChange={(e) => upd(i, 'dose', e.target.value)} /></div>
              <div><label>{t('howOften')}</label><select value={m.freq} onChange={(e) => upd(i, 'freq', e.target.value)}>{FREQS.map((c) => <option key={c} value={c}>{fqLabel(c)}</option>)}</select></div>
              <div><label>{t('foodLbl')}</label><select value={m.food} onChange={(e) => upd(i, 'food', e.target.value)}><option value="after">{t('food_after')}</option><option value="before">{t('food_before')}</option><option value="">—</option></select></div>
              <div><label>{t('daysLbl')}</label><input inputMode="numeric" value={m.days} onChange={(e) => upd(i, 'days', e.target.value)} /></div>
            </div>
            {meds.length > 1 && <button type="button" className="btn ghost small" style={{ marginTop: '.6rem' }} onClick={() => setMeds(meds.filter((_, j) => j !== i))}><Trash2 size={14} /> {t('remove')}</button>}
          </div>
        ))}
        <button type="button" className="btn ghost small" onClick={() => setMeds([...meds, blank()])}><Plus size={14} /> {t('addMedicine')}</button>
        <label htmlFor="ad">{t('adviceOnePerLine')}</label><textarea id="ad" style={{ minHeight: 90 }} value={advice} onChange={(e) => setAdvice(e.target.value)} />
        <label htmlFor="fu">{t('followUpDays')}</label><input id="fu" inputMode="numeric" style={{ maxWidth: 160 }} value={fu} onChange={(e) => setFu(e.target.value)} />
        <label className="check" style={{ marginTop: '.85rem' }}>
          <input type="checkbox" checked={addToSchedule} onChange={(e) => setAddToSchedule(e.target.checked)} />
          <span>Also add these medicines to the patient&apos;s daily medication schedule</span>
        </label>
        <div style={{ marginTop: '1.2rem' }}><button className="btn" disabled={busy}><Send size={16} /> {busy ? t('wait') : t('sendRx')}</button></div>
      </form>
      {preview && (
        <div className="panel tint" style={{ marginTop: '1rem' }} lang={sent.patient.language}>
          <h3>{t('previewFor', { n: sent.patient.name })} ({sent.patient.language.toUpperCase()})</h3>
          {preview.medicines.map((m, i) => <p key={i}>{m.text}</p>)}
          {preview.followUp?.text && <p>{preview.followUp.text}</p>}
        </div>
      )}
    </>
  );
}
