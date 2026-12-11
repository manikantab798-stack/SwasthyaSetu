import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Download, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { http, errMsg } from '../services/api.js';

export default function Privacy() {
  const { t, user, setConsent, logout, notify } = useApp();
  const nav = useNavigate();
  const [log, setLog] = useState([]);
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (user.role === 'patient') http.get('/me/access-log').then(({ data }) => setLog(data.log)).catch(() => {}); }, [user.role]);

  const exportData = async () => {
    try {
      const r = await http.get('/me/export', { responseType: 'blob' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(r.data); a.download = 'my-swasthya-setu-data.json'; a.click();
    } catch (e) { notify(errMsg(e)); }
  };
  const del = async () => {
    if (!pw) return notify(t('errPw'));
    if (!window.confirm(t('deleteWarn'))) return;
    setBusy(true);
    try { await http.delete('/me', { data: { password: pw } }); notify(t('deleted')); logout(); nav('/'); }
    catch (e) { notify(errMsg(e)); }
    setBusy(false);
  };
  const aiOn = !!user.consent?.ai;

  return (
    <>
      <div className="pagehead"><h1>{t('privTitle')}</h1><p className="muted">{t('privSub')}</p></div>
      <div className="grid2">
        <div className="panel">
          <h3>{t('consentsTitle')}</h3>
          <p>{t('termsAccepted', { d: user.consent?.terms ? new Date(user.consent.terms).toLocaleDateString() : '—' })} · <Link to="/privacy-policy">{t('policyLink')}</Link></p>
          <p><span className={`chip ${aiOn ? 'ok' : 'mid'}`}>{aiOn ? t('aiAllowed') : t('aiNotAllowed')}</span></p>
          <p className="muted" style={{ fontSize: '.9rem' }}>{t('aiConsentBody')}</p>
          <button className="btn ghost" onClick={() => setConsent({ ai: !aiOn }).catch((e) => notify(errMsg(e)))}>{aiOn ? t('withdraw') : t('allow')}</button>
        </div>
        <div className="panel">
          <h3>{t('exportTitle')}</h3><p className="muted">{t('exportSub')}</p>
          <button className="btn" onClick={exportData}><Download size={16} /> {t('exportData')}</button>
        </div>
      </div>
      {user.role === 'patient' && (
        <div className="panel" style={{ marginTop: '1rem' }}>
          <h3>{t('accessLogTitle')}</h3>
          {log.length === 0 ? <p className="muted">{t('noAccess')}</p> : log.map((l) => <div className="dose" key={l.id}><span><b>{l.actorName}</b> ({t('role_' + l.actorRole)}): {l.action}</span><span className="muted">{new Date(l.createdAt).toLocaleString()}</span></div>)}
        </div>
      )}
      {user.role !== 'admin' && (
        <div className="panel" style={{ marginTop: '1rem', borderColor: '#E9B896' }}>
          <h3>{t('deleteTitle')}</h3><p>{t('deleteWarn')}</p>
          <label htmlFor="dpw">{t('confirmPw')}</label><input id="dpw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} style={{ maxWidth: 320 }} autoComplete="current-password" />
          <div style={{ marginTop: '.8rem' }}><button className="btn danger" onClick={del} disabled={busy}><Trash2 size={16} /> {t('deleteBtn')}</button></div>
        </div>
      )}
    </>
  );
}
