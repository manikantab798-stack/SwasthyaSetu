import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Sparkles, CalendarPlus } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { LANGS } from '../i18n.js';
import { parsePrescription, explain, SAMPLE_RX, FREQ } from '../services/nlp.js';
import ListenButton from '../components/ListenButton.jsx';
import { http } from '../services/api.js';

export default function Translate() {
  const { t, lang, addMeds, addDocument, notify } = useApp();
  const loc = useLocation();
  const nav = useNavigate();
  const [text, setText] = useState(loc.state?.text || '');
  const [target, setTarget] = useState(lang);
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);

  // Server engine first; if the network is down, the same engine bundled in the app answers instead.
  const fetchExplain = async (l) => {
    setBusy(true);
    try {
      const { data: d } = await http.post('/translate', { text, lang: l });
      setData(d);
    } catch {
      const p = parsePrescription(text);
      setData(!p.medicines.length && !p.conditions.length ? { empty: true } : { parsed: p, result: explain(p, l) });
    }
    setBusy(false);
  };
  const run = () => fetchExplain(target);
  useEffect(() => { if (data && !data.empty) fetchExplain(target); }, [target]); // eslint-disable-line react-hooks/exhaustive-deps
  const parsed = data?.parsed;
  const result = data?.result;
  const langInfo = LANGS.find((l) => l.code === target);
  const speakAll = result ? [...result.conditions.map((c) => c.text), ...result.sentences.map((s) => s.text)].join(' ') : '';

  const schedule = async () => {
    const list = parsed.medicines.filter((m) => FREQ[m.freq].times.length).map((m) => ({ name: m.name, dose: m.dose, times: FREQ[m.freq].times, days: m.days, food: m.food }));
    const msg = await addMeds(list);
    if (msg) return notify(msg);
    notify(`${list.length} medicines added to your schedule`);
    nav('/app/medications');
  };
  const saveRecord = async () => {
    const msg = await addDocument({ type: 'Prescription', name: `Prescription ${new Date().toLocaleDateString()}`, text });
    notify(msg || 'Saved to My records');
  };

  return (
    <>
      <div className="pagehead"><h1>{t('translate')}</h1><p className="muted">Paste the text from your prescription or discharge summary. We explain it in simple words.</p></div>
      <div className="grid2">
        <div className="panel">
          <label htmlFor="rx" style={{ marginTop: 0 }}>Prescription text</label>
          <textarea id="rx" value={text} onChange={(e) => setText(e.target.value)} placeholder="Example: Tab. Metformin 500 mg BD after food x 30 days" />
          <div className="row" style={{ marginTop: '.8rem' }}>
            <button className="btn ghost small" onClick={() => setText(SAMPLE_RX)}>Use sample prescription</button>
          </div>
          <label htmlFor="tl">Explain in</label>
          <select id="tl" value={target} onChange={(e) => setTarget(e.target.value)}>{LANGS.map((l) => <option key={l.code} value={l.code}>{l.native} ({l.name})</option>)}</select>
          <div style={{ marginTop: '1rem' }}><button className="btn" onClick={run} disabled={!text.trim() || busy}><Sparkles size={18} /> Explain it</button></div>
        </div>

        <div className="panel tint" aria-live="polite">
          {!data && !busy && <p style={{ margin: 0 }}>Your explanation will appear here.</p>}
          {busy && <p style={{ margin: 0 }}>Working on it…</p>}
          {data?.empty && <p className="err" style={{ margin: 0 }}>We could not find any medicines. Write each medicine on its own line, like “Tab. Metformin 500 mg BD”.</p>}
          {result && (
            <div lang={target}>
              <div className="row" style={{ justifyContent: 'space-between' }}><h2 style={{ margin: 0 }}>{langInfo.native}</h2><ListenButton text={speakAll} langCode={langInfo.speech} /></div>
              {result.conditions.length > 0 && <><h3 style={{ marginTop: '1rem' }}>Your condition</h3>{result.conditions.map((c) => <p key={c.key}>{c.text}</p>)}</>}
              <h3 style={{ marginTop: '1rem' }}>How to take your medicines</h3>
              {result.sentences.map((s, i) => <p key={i}><strong>{s.medicine.name}.</strong> {s.text}</p>)}
              <div className="row" style={{ marginTop: '1rem' }}>
                <button className="btn" onClick={schedule}><CalendarPlus size={18} /> Add to my schedule</button>
                <button className="btn ghost" onClick={saveRecord}>Save to records</button>
              </div>
              <p className="muted" style={{ marginTop: '1rem', fontSize: '.9rem' }}>Check with your doctor or pharmacist if anything is unclear.</p>
            </div>
          )}
        </div>
      </div>

      {result && (
        <div className="panel" style={{ marginTop: '1rem' }}>
          <h3>What we found in your prescription</h3>
          <div className="tablewrap"><table>
            <thead><tr><th>Medicine</th><th>Dose</th><th>How often</th><th>Food</th><th>Days</th></tr></thead>
            <tbody>{parsed.medicines.map((m, i) => <tr key={i}><td>{m.form} {m.name}</td><td>{m.dose || '—'}</td><td>{FREQ[m.freq].t.en}</td><td>{m.food ? `${m.food} food` : '—'}</td><td>{m.days || '—'}</td></tr>)}</tbody>
          </table></div>
        </div>
      )}
    </>
  );
}
