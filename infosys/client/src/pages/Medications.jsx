import { useState } from 'react';
import { Check, BellRing, Trash2, Plus, MessageSquare, Send, Smartphone, X } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { todaysDoses } from './Dashboard.jsx';
import { http, errMsg } from '../services/api.js';

export default function Medications() {
  const { t, meds, doses, markDose, removeMed, addMeds, user, notify } = useApp();
  const [form, setForm] = useState({ name: '', dose: '', time: '08:00' });
  const [showModal, setShowModal] = useState(false);
  const [phone, setPhone] = useState(user.caregiverPhone || '');
  const [sending, setSending] = useState(false);
  const list = todaysDoses(meds, doses);
  const missed = list.filter((d) => d.status === 'missed');
  const taken = list.filter((d) => d.status === 'taken').length;

  const alertMessage = `⚠️ Swasthya Setu Health Alert:\nPatient: ${user.name}\nMissed Medicine(s):\n${missed.map((m) => `• ${m.med.name} ${m.med.dose || ''} at ${m.time}`).join('\n')}\nPlease check on the patient and ensure dose compliance.`;

  const add = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const msg = await addMeds([{ name: form.name.trim(), dose: form.dose, times: [form.time], days: null }]);
    if (msg) return notify(msg);
    setForm({ name: '', dose: '', time: '08:00' });
  };

  const alertCaregiver = async () => {
    setSending(true);
    try {
      await http.post('/notifications/caregiver', { message: alertMessage, phone: phone.trim() });
      notify(t('caregiverSent', { p: phone || user.caregiverPhone || 'caregiver' }));
      setShowModal(false);
    } catch (e) {
      notify(errMsg(e));
    } finally {
      setSending(false);
    }
  };

  const openWhatsApp = () => {
    const cleanPhone = phone.replace(/\D/g, '');
    const intlPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const url = `https://api.whatsapp.com/send?${intlPhone ? `phone=${intlPhone}&` : ''}text=${encodeURIComponent(alertMessage)}`;
    window.open(url, '_blank');
  };

  const openSms = () => {
    const url = `sms:${phone}?body=${encodeURIComponent(alertMessage)}`;
    window.open(url, '_blank');
  };

  return (
    <>
      <div className="pagehead"><h1>{t('medications')}</h1><p className="muted">{t('medsToday', { a: taken, b: list.length })}</p></div>
      {missed.length > 0 && (
        <div className="panel" style={{ background: '#FBE3D2', borderColor: '#E9B896', marginBottom: '1rem' }} role="alert">
          <h3>{t('missedTitle', { n: missed.length })}</h3>
          <p>{missed.map((m) => `${m.med.name} ${m.time}`).join(', ')}. {t('missedHelp')}</p>
          <button className="btn small" onClick={() => setShowModal(true)}><BellRing size={16} /> {t('tellCaregiver')}</button>
        </div>
      )}

      {showModal && (
        <div className="overlay" role="dialog" aria-modal="true">
          <div className="modal" style={{ maxWidth: '520px' }}>
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: '1rem' }}>
              <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '.5rem' }}><BellRing size={22} color="#B4541A" /> Caregiver Alert Dispatch</h2>
              <button className="btn ghost small" onClick={() => setShowModal(false)}><X size={18} /></button>
            </div>
            <p className="muted" style={{ margin: '0 0 1rem' }}>Notify family or community health worker about missed doses immediately.</p>
            <label htmlFor="cg-phone">Caregiver Mobile Number</label>
            <input id="cg-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit mobile number" style={{ marginBottom: '1rem' }} />
            <label htmlFor="cg-msg">Alert Preview</label>
            <textarea id="cg-msg" readOnly value={alertMessage} style={{ minHeight: '110px', fontSize: '.88rem', background: '#F7FAFC' }} />
            <div className="row" style={{ marginTop: '1.25rem', gap: '.6rem' }}>
              <button className="btn" disabled={sending} onClick={alertCaregiver}><Send size={16} /> {sending ? 'Queueing...' : 'Queue In-App Alert'}</button>
              <button className="btn ghost" onClick={openWhatsApp} style={{ background: '#25D366', color: '#fff', borderColor: '#25D366' }}><MessageSquare size={16} /> WhatsApp</button>
              <button className="btn ghost" onClick={openSms}><Smartphone size={16} /> SMS</button>
            </div>
          </div>
        </div>
      )}
      <div className="panel">
        <h2>{t('todaysDoses')}</h2>
        {list.length === 0 && <p>{t('noMedsHint')}</p>}
        {list.map(({ med, time, status }) => (
          <div className="dose" key={med.id + time}>
            <div className="row"><span className="time">{time}</span><div><strong>{med.name} {med.dose}</strong><div className="muted">{med.food ? t('food_' + med.food) : ''}{med.days ? ` · ${t('daysN', { n: med.days })}` : ''}</div></div></div>
            <div className="row">
              <span className={`chip ${status === 'taken' ? 'ok' : status === 'missed' ? 'warn' : ''}`}>{t('st_' + status)}</span>
              {status !== 'taken' && <button className="btn small" onClick={() => markDose(med.id, time)}><Check size={16} /> {t('taken')}</button>}
            </div>
          </div>
        ))}
      </div>
      <div className="grid2" style={{ marginTop: '1rem' }}>
        <form className="panel" onSubmit={add}>
          <h3>{t('addMedicine')}</h3>
          <label htmlFor="mn">{t('medName')}</label><input id="mn" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <div className="grid2"><div><label htmlFor="md">{t('dose')}</label><input id="md" placeholder="500 mg" value={form.dose} onChange={(e) => setForm({ ...form, dose: e.target.value })} /></div>
            <div><label htmlFor="mt">{t('time')}</label><input id="mt" type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} /></div></div>
          <button className="btn" style={{ marginTop: '1rem' }}><Plus size={18} /> {t('addReminder')}</button>
        </form>
        <div className="panel">
          <h3>{t('allMedicines')}</h3>
          {meds.length === 0 ? <p className="muted">{t('nothingYet')}</p> : meds.map((m) => (
            <div className="dose" key={m.id}><div><strong>{m.name} {m.dose}</strong><div className="muted">{m.times.join(', ')}</div></div>
              <button className="btn ghost small" onClick={() => removeMed(m.id)} aria-label={`${t('remove')} ${m.name}`}><Trash2 size={16} /></button></div>
          ))}
        </div>
      </div>
    </>
  );
}
