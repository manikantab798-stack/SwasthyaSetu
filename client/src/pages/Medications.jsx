import { useState } from 'react';
import { Check, BellRing, Trash2, Plus, MessageSquare, Send, Smartphone, X, Pill, Utensils } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { todaysDoses, timeOfDayKey } from './Dashboard.jsx';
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
  const pct = list.length > 0 ? Math.round((taken / list.length) * 100) : 0;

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
      <div className="pagehead">
        <h1>{t('medications')}</h1>
        <p className="muted">{t('medsToday', { a: taken, b: list.length })}</p>
      </div>

      {list.length > 0 && (
        <div className="panel tint" style={{ marginBottom: '1rem' }}>
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: '.4rem' }}>
            <strong style={{ color: 'var(--primary-dark)' }}>{t('todaysProgress')}</strong>
            <span className={`chip ${pct >= 80 ? 'ok' : pct >= 50 ? 'mid' : 'warn'}`}>{pct}%</span>
          </div>
          <div className="progress">
            <i style={{ width: `${Math.max(3, pct)}%` }} />
          </div>
        </div>
      )}

      {missed.length > 0 && (
        <div className="panel warm" style={{ marginBottom: '1rem' }} role="alert">
          <h3 style={{ color: '#9A420D' }}>{t('missedTitle', { n: missed.length })}</h3>
          <p style={{ marginBottom: '.75rem' }}>{missed.map((m) => `${m.med.name} (${m.time})`).join(', ')}. {t('missedHelp')}</p>
          <button className="btn accent small" onClick={() => setShowModal(true)}>
            <BellRing size={16} /> {t('tellCaregiver')}
          </button>
        </div>
      )}

      {showModal && (
        <div className="overlay" role="dialog" aria-modal="true">
          <div className="modal" style={{ maxWidth: '520px' }}>
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: '.75rem' }}>
              <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '.5rem' }}>
                <BellRing size={22} color="#D96B27" /> {t('caregiverModalTitle')}
              </h2>
              <button className="btn ghost small" onClick={() => setShowModal(false)} aria-label={t('close')}>
                <X size={18} />
              </button>
            </div>
            <p className="muted" style={{ margin: '0 0 .9rem' }}>{t('caregiverModalSub')}</p>
            <label htmlFor="cg-phone">{t('caregiverNum')}</label>
            <input id="cg-phone" inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t('phonePlaceholder10')} style={{ marginBottom: '.75rem' }} />
            <label htmlFor="cg-msg">{t('messageLbl')}</label>
            <textarea id="cg-msg" readOnly value={alertMessage} style={{ minHeight: '115px', fontSize: '.88rem', background: 'var(--paper)' }} />
            <div className="row" style={{ marginTop: '1.15rem', gap: '.6rem' }}>
              <button className="btn" disabled={sending} onClick={alertCaregiver}>
                <Send size={16} /> {sending ? t('wait') : t('sendInAppAlert')}
              </button>
              <button className="btn ok" onClick={openWhatsApp} style={{ background: '#16A34A', borderColor: '#16A34A' }}>
                <MessageSquare size={16} /> WhatsApp
              </button>
              <button className="btn ghost" onClick={openSms}>
                <Smartphone size={16} /> SMS
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="panel">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: '.5rem' }}>
          <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '.5rem' }}>
            <Pill size={20} color="var(--primary)" /> {t('todaysDoses')}
          </h2>
        </div>
        {list.length === 0 && <p className="muted" style={{ margin: '.5rem 0 0' }}>{t('noMedsHint')}</p>}
        {list.map(({ med, time, status }) => (
          <div className="dose" key={med.id + time}>
            <div className="row" style={{ gap: '.85rem' }}>
              <span className="time-pill">
                <span className="hm">{time}</span>
                <span className="tod">{t(timeOfDayKey(time))}</span>
              </span>
              <div>
                <strong style={{ fontSize: '1.05rem' }}>{med.name} {med.dose}</strong>
                <div className="row" style={{ gap: '.4rem', marginTop: '.25rem' }}>
                  {med.food && (
                    <span className="chip">
                      <Utensils size={12} /> {t('food_' + med.food)}
                    </span>
                  )}
                  {med.days && <span className="muted" style={{ fontSize: '.86rem' }}>{t('daysN', { n: med.days })}</span>}
                </div>
              </div>
            </div>
            <div className="row">
              <span className={`chip ${status === 'taken' ? 'ok' : status === 'missed' ? 'danger' : 'mid'}`}>
                {t('st_' + status)}
              </span>
              {status !== 'taken' && (
                <button className="btn ok small" onClick={() => markDose(med.id, time)}>
                  <Check size={16} /> {t('markTaken')}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="grid2" style={{ marginTop: '1.1rem' }}>
        <form className="panel" onSubmit={add}>
          <h3>{t('addMedicine')}</h3>
          <label htmlFor="mn">{t('medName')}</label>
          <input id="mn" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t('medPlaceholder')} />
          <div className="grid2">
            <div>
              <label htmlFor="md">{t('dose')}</label>
              <input id="md" placeholder="500 mg" value={form.dose} onChange={(e) => setForm({ ...form, dose: e.target.value })} />
            </div>
            <div>
              <label htmlFor="mt">{t('time')}</label>
              <input id="mt" type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
            </div>
          </div>
          <button className="btn" style={{ marginTop: '1rem' }}><Plus size={18} /> {t('addReminder')}</button>
        </form>

        <div className="panel">
          <h3>{t('allMedicines')}</h3>
          {meds.length === 0 ? (
            <p className="muted">{t('nothingYet')}</p>
          ) : (
            meds.map((m) => (
              <div className="dose" key={m.id}>
                <div>
                  <strong>{m.name} {m.dose}</strong>
                  <div className="muted" style={{ fontSize: '.9rem' }}>{m.times.join(', ')}</div>
                </div>
                <button className="btn ghost small" onClick={() => removeMed(m.id)} aria-label={`${t('remove')} ${m.name}`}>
                  <Trash2 size={16} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
}
