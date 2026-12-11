import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { http } from '../services/api.js';

export default function PatientPicker({ value, onPick }) {
  const { t } = useApp();
  const [q, setQ] = useState('');
  const [rows, setRows] = useState([]);

  useEffect(() => {
    if (value) { setRows([]); return undefined; }
    const id = setTimeout(() => {
      http.get('/patients', { params: q.trim() ? { q: q.trim() } : {} })
        .then(({ data }) => setRows((data.patients || []).slice(0, 12)))
        .catch(() => setRows([]));
    }, q.trim() ? 200 : 0);
    return () => clearTimeout(id);
  }, [q, value]);

  if (value) {
    return (
      <div className="row">
        <span className="chip">{value.name}{value.village ? ` · ${value.village}` : ''}</span>
        <button type="button" className="btn ghost small" onClick={() => onPick(null)} aria-label={t('clear')}>
          <X size={14} />
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="row">
        <Search size={18} aria-hidden />
        <input
          style={{ flex: 1 }}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t('searchPatient')}
          aria-label={t('searchPatient')}
        />
      </div>
      {rows.length > 0 ? (
        <div className="row" style={{ marginTop: '.45rem', gap: '.4rem', flexWrap: 'wrap' }}>
          {rows.map((p) => (
            <button type="button" key={p.id} className="btn ghost small" onClick={() => onPick(p)}>
              {p.name} · {p.village || p.phone}
            </button>
          ))}
        </div>
      ) : (
        <p className="muted" style={{ margin: '.4rem 0 0', fontSize: '.85rem' }}>{t('noPatients')}</p>
      )}
    </div>
  );
}
