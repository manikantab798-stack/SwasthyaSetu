import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { http, errMsg } from '../services/api.js';

export default function AdminUsers() {
  const { t, notify } = useApp();
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [rows, setRows] = useState(null);
  const load = () => http.get('/admin/users', { params: { q, role } }).then(({ data }) => setRows(data.users)).catch((e) => { notify(errMsg(e)); setRows([]); });
  useEffect(() => { const id = setTimeout(load, 250); return () => clearTimeout(id); }, [q, role]); // eslint-disable-line react-hooks/exhaustive-deps
  const change = async (u, patch) => { try { await http.put(`/admin/users/${u.id}`, patch); load(); } catch (e) { notify(errMsg(e)); } };

  return (
    <>
      <div className="pagehead"><h1>{t('navUsers')}</h1><p className="muted">{t('usersSub')}</p></div>
      <div className="row" style={{ marginBottom: '1rem' }}>
        <input style={{ maxWidth: 300 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchPlaceholder')} aria-label={t('searchPlaceholder')} />
        <select style={{ maxWidth: 200 }} value={role} onChange={(e) => setRole(e.target.value)} aria-label={t('roleFilter')}>
          <option value="">{t('allRoles')}</option>{['patient', 'worker', 'doctor', 'admin'].map((r) => <option key={r} value={r}>{t('role_' + r)}</option>)}
        </select>
      </div>
      {rows === null ? <p>{t('wait')}</p> : (
        <div className="tablewrap"><table>
          <thead><tr><th>{t('fullName')}</th><th>{t('username')}</th><th>{t('roleLbl')}</th><th>{t('mobile')}</th><th>{t('village')}</th><th>{t('colStatus')}</th><th></th></tr></thead>
          <tbody>{rows.map((u) => (
            <tr key={u.id}><td>{u.name}</td><td>{u.username || '—'}</td><td>{t('role_' + u.role)}</td><td>{u.phone}</td><td>{u.village || '—'}</td>
              <td>{u.active === false ? <span className="chip warn">{t('disabled')}</span> : u.verified === false ? <span className="chip warn">{t('awaitingApproval')}</span> : <span className="chip ok">{t('active')}</span>}</td>
              <td><div className="row">
                {u.role !== 'patient' && u.role !== 'admin' && <button className="btn ghost small" onClick={() => change(u, { verified: u.verified === false })}>{u.verified === false ? t('approve') : t('revoke')}</button>}
                {u.role !== 'admin' && <button className="btn ghost small" onClick={() => change(u, { active: u.active === false })}>{u.active === false ? t('enable') : t('disable')}</button>}
              </div></td></tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}
