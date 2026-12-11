import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { LANGS, makeT } from '../i18n.js';
import { http, errMsg } from '../services/api.js';
import AiConsentModal from '../components/AiConsentModal.jsx';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

export const todayKey = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in the user's local time
const DEMO = { patient: '9000000001', worker: '9000000002', doctor: '9000000004', admin: '9000000003' };

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(!!localStorage.getItem('rh_token'));
  const [lang, setLangState] = useState(() => localStorage.getItem('rh_lang') || 'en');
  const [documents, setDocuments] = useState([]);
  const [meds, setMeds] = useState([]);
  const [doses, setDoses] = useState({});
  const [toast, setToast] = useState(null);
  const [dlg, setDlg] = useState(null); // AI consent dialog: { resolve }

  useEffect(() => { document.documentElement.lang = lang; localStorage.setItem('rh_lang', lang); }, [lang]);
  const notify = useCallback((msg) => { setToast(msg); setTimeout(() => setToast(null), 3500); }, []);

  const loadData = useCallback(async () => {
    try {
      const [d, m, ds] = await Promise.all([
        http.get('/documents'), http.get('/medications'), http.get('/medications/doses', { params: { date: todayKey() } }),
      ]);
      setDocuments(d.data.documents); setMeds(m.data.medications); setDoses(ds.data.doses);
    } catch (e) { notify(errMsg(e, 'Could not load your data.')); }
  }, [notify]);

  const startSession = useCallback(async (token, u) => {
    localStorage.setItem('rh_token', token);
    setUser(u); setLangState(u.language || 'en');
    await loadData();
  }, [loadData]);

  // Restore the session on page refresh.
  useEffect(() => {
    const token = localStorage.getItem('rh_token');
    if (!token) return;
    http.get('/auth/me')
      .then(async ({ data }) => { setUser(data.user); setLangState(data.user.language || 'en'); await loadData(); })
      .catch(() => localStorage.removeItem('rh_token'))
      .finally(() => setBooting(false));
  }, [loadData]);

  const value = useMemo(() => ({
    user, booting, lang, t: makeT(lang), langInfo: LANGS.find((l) => l.code === lang) || LANGS[0],
    documents, meds, doses, toast, notify,

    setLang: (l) => {
      setLangState(l);
      if (user) http.put('/auth/me', { language: l }).then(({ data }) => setUser(data.user)).catch(() => {});
    },
    // Each of these returns an error message string, or null on success.
    register: async (data) => {
      try { const r = await http.post('/auth/register', data); await startSession(r.data.token, r.data.user); return null; }
      catch (e) { return errMsg(e); }
    },
    login: async (identifier, password) => {
      try { const r = await http.post('/auth/login', { identifier, password }); await startSession(r.data.token, r.data.user); return null; }
      catch (e) { return errMsg(e); }
    },
    demoLogin: async (role) => {
      try { const r = await http.post('/auth/login', { identifier: DEMO[role], password: 'demo123' }); await startSession(r.data.token, r.data.user); return null; }
      catch (e) { return errMsg(e, 'Demo accounts are missing. Run "npm run seed" in the server folder.'); }
    },
    // Resolves true when the user has allowed (or already allowed) sending text or images to the AI service.
    requestAiConsent: () => (user?.consent?.ai ? Promise.resolve(true) : new Promise((resolve) => setDlg({ resolve }))),
    setConsent: async (patch) => { const { data } = await http.put('/auth/consent', patch); setUser(data.user); },
    logout: () => { localStorage.removeItem('rh_token'); setUser(null); setDocuments([]); setMeds([]); setDoses({}); },
    updateProfile: async (patch) => {
      try { const { data } = await http.put('/auth/me', patch); setUser(data.user); if (patch.language) setLangState(patch.language); return null; }
      catch (e) { return errMsg(e); }
    },

    // doc = { type, name, text?, file? }
    addDocument: async ({ file, ...fields }) => {
      try {
        const fd = new FormData();
        Object.entries(fields).forEach(([k, v]) => v != null && fd.append(k, v));
        if (file) fd.append('file', file);
        const { data } = await http.post('/documents', fd);
        setDocuments((x) => [data.document, ...x]);
        return null;
      } catch (e) { return errMsg(e); }
    },
    removeDocument: async (id) => {
      try { await http.delete(`/documents/${id}`); setDocuments((x) => x.filter((d) => d.id !== id)); }
      catch (e) { notify(errMsg(e)); }
    },
    addMeds: async (list) => {
      try {
        const items = list.map((m) => ({ ...m, startedOn: todayKey() }));
        const { data } = await http.post('/medications', { items });
        setMeds((x) => [...data.medications, ...x]);
        return null;
      } catch (e) { return errMsg(e); }
    },
    removeMed: async (id) => {
      try { await http.delete(`/medications/${id}`); setMeds((x) => x.filter((m) => m.id !== id)); }
      catch (e) { notify(errMsg(e)); }
    },
    markDose: async (medId, time, status = 'taken') => {
      const key = `${medId}|${todayKey()}|${time}`;
      setDoses((d) => ({ ...d, [key]: status })); // optimistic
      try { await http.post(`/medications/${medId}/doses`, { date: todayKey(), time, status }); }
      catch (e) { setDoses((d) => { const n = { ...d }; delete n[key]; return n; }); notify(errMsg(e)); }
    },
  }), [user, booting, lang, documents, meds, doses, toast, notify, startSession]);

  return (
    <Ctx.Provider value={value}>
      {children}
      {toast && <div className="toast" role="status">{toast}</div>}
      {dlg && (
        <AiConsentModal t={makeT(lang)} onNo={() => { dlg.resolve(false); setDlg(null); }}
          onYes={async () => { try { const { data } = await http.put('/auth/consent', { ai: true }); setUser(data.user); dlg.resolve(true); } catch { dlg.resolve(false); } setDlg(null); }} />
      )}
    </Ctx.Provider>
  );
}
