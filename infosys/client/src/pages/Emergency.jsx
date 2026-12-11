import { useState, useEffect } from 'react';
import { Phone, MapPin, Send, Navigation, AlertTriangle, ShieldAlert, HeartPulse, Building2, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { FIRST_AID } from './kb.js';
import ListenButton from '../components/ListenButton.jsx';
import { http, errMsg } from '../services/api.js';

const CONTACTS = [
  ['cAmbulance', '108', 'Emergency Ambulance (Free 24x7)'],
  ['cMother', '102', 'Janani Shishu Suraksha (Maternal & Infant Ambulance)'],
  ['cNational', '112', 'National Emergency Police / Fire / Medical'],
  ['cHealth', '104', 'Medical Advice Helpline & Blood Bank Info'],
  ['cWomen', '181', 'Women Safety & Helpline']
];

export default function Emergency() {
  const { t, lang, langInfo, user, notify } = useApp();
  const [openAid, setOpenAid] = useState(0);
  const [facilities, setFacilities] = useState([]);
  const [districts, setDistricts] = useState(['All Districts']);
  const [selDistrict, setSelDistrict] = useState('All Districts');
  const [selType, setSelType] = useState('all');
  const [dispatchInfo, setDispatchInfo] = useState(null);
  const [dispatching, setDispatching] = useState(false);

  useEffect(() => {
    http.get(`/facilities?district=${selDistrict}&type=${selType}`)
      .then(({ data }) => {
        setFacilities(data.facilities || []);
        if (data.districts) setDistricts(data.districts);
      })
      .catch((e) => notify(errMsg(e)));
  }, [selDistrict, selType, notify]);

  // Request GPS and generate emergency dispatch coordinates
  const triggerAmbulanceDispatch = () => {
    setDispatching(true);
    const send = (coords) => {
      http.post('/facilities/dispatch', {
        lat: coords?.latitude,
        lng: coords?.longitude,
        condition: 'Medical emergency reported in rural community',
        landmark: user.village || 'Village main entrance'
      }).then(({ data }) => {
        setDispatchInfo(data);
        notify('Emergency alert message prepared!');
      }).catch((e) => notify(errMsg(e)))
        .finally(() => setDispatching(false));
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => send(pos.coords),
        () => send(null),
        { timeout: 7000 }
      );
    } else {
      send(null);
    }
  };

  const aid = FIRST_AID[openAid] || FIRST_AID[0];

  return (
    <>
      {/* Red Alert Header */}
      <div className="sos" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <ShieldAlert size={28} /> {t('emergency')} 108
          </h2>
          <p style={{ margin: '0.25rem 0 0', color: 'var(--mist)' }}>
            Free 24x7 Government Medical Emergency Ambulance Service
          </p>
        </div>
        <div className="row" style={{ gap: '0.75rem' }}>
          <a className="btn light" href="tel:108" style={{ textDecoration: 'none', fontWeight: 'bold' }}>
            <Phone size={18} /> {t('callAmbulance')}
          </a>
          <button className="btn ghost" onClick={triggerAmbulanceDispatch} disabled={dispatching} style={{ color: '#FFFFFF', borderColor: '#FFFFFF' }}>
            <Send size={18} /> {dispatching ? 'Getting GPS…' : t('dispatchAmbulance')}
          </button>
        </div>
      </div>

      {/* Ambulance Dispatch Message Modal / Card */}
      {dispatchInfo && (
        <div className="panel" style={{ marginTop: '1rem', background: '#FEF2F2', borderColor: '#F87171' }}>
          <h3 style={{ color: '#991B1B', marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertTriangle size={20} color="#DC2626" /> Ready to Dispatch to 108 / Caregiver
          </h3>
          <pre style={{ whiteSpace: 'pre-wrap', background: '#FFFFFF', padding: '0.8rem', borderRadius: '6px', fontSize: '0.9rem', border: '1px solid #FECACA' }}>
            {dispatchInfo.message}
          </pre>
          <div className="row" style={{ marginTop: '0.75rem', gap: '0.75rem' }}>
            <a className="btn danger small" href={dispatchInfo.smsUrl}>
              <Phone size={14} /> Send SMS to 108
            </a>
            <a className="btn small" href={dispatchInfo.whatsappUrl} target="_blank" rel="noopener noreferrer" style={{ background: '#25D366', borderColor: '#25D366' }}>
              <Send size={14} /> Share on WhatsApp
            </a>
            <button className="btn ghost small" onClick={() => setDispatchInfo(null)}>
              Close
            </button>
          </div>
        </div>
      )}

      {/* 2-Column: Left = PHC / CHC Locator; Right = Speed-dial & First Aid */}
      <div className="grid2" style={{ marginTop: '1.25rem', alignItems: 'start' }}>
        {/* Left: Interactive Facility Directory */}
        <div className="panel">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Building2 size={22} color="#4A7FA7" /> {t('phcLocator')}
            </h2>
            <div className="row" style={{ gap: '0.5rem' }}>
              <select value={selDistrict} onChange={(e) => setSelDistrict(e.target.value)} style={{ padding: '0.35rem' }}>
                {districts.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
              <select value={selType} onChange={(e) => setSelType(e.target.value)} style={{ padding: '0.35rem' }}>
                <option value="all">All Types</option>
                <option value="PHC">PHC (Primary)</option>
                <option value="CHC">CHC (Community)</option>
                <option value="District Hospital">Civil Hospital</option>
              </select>
            </div>
          </div>

          <p className="muted" style={{ fontSize: '0.9rem', margin: '0.5rem 0 1rem' }}>
            Verified government facilities with beds, doctors on duty, and ambulance availability.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {facilities.map((fac) => (
              <div key={fac.id} style={{ border: '1px solid #CBD5E1', borderRadius: '8px', padding: '0.85rem', background: '#FFFFFF' }}>
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <h4 style={{ margin: 0, fontSize: '1.05rem', color: '#1E293B' }}>{fac.name}</h4>
                    <p className="muted" style={{ margin: '0.2rem 0', fontSize: '0.85rem' }}>
                      {fac.village}, {fac.mandal}, {fac.district} · <b>~{fac.distanceKm} km away</b>
                    </p>
                    <p style={{ margin: '0.2rem 0', fontSize: '0.85rem' }}>
                      <b>Doctor:</b> {fac.doctorOnDuty} · <b>Beds:</b> {fac.beds}
                    </p>
                  </div>
                  <span className={`chip ${fac.type === 'District Hospital' ? 'ok' : 'mid'}`} style={{ fontSize: '0.75rem' }}>
                    {fac.type}
                  </span>
                </div>

                <div className="row" style={{ gap: '0.35rem', margin: '0.5rem 0', flexWrap: 'wrap' }}>
                  {fac.services.map((srv, idx) => (
                    <span key={idx} style={{ background: '#F1F5F9', color: '#334155', padding: '2px 8px', borderRadius: '12px', fontSize: '0.75rem' }}>
                      ✓ {srv}
                    </span>
                  ))}
                </div>

                <div className="row" style={{ marginTop: '0.6rem', gap: '0.5rem' }}>
                  <a className="btn ghost small" href={`tel:${fac.phone}`}>
                    <Phone size={14} /> Call {fac.phone}
                  </a>
                  <a
                    className="btn ghost small"
                    href={`https://www.google.com/maps/dir/?api=1&destination=${fac.lat},${fac.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Navigation size={14} /> Directions
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Emergency Numbers & Step-by-Step First Aid */}
        <div>
          {/* Emergency Helplines */}
          <div className="panel" style={{ marginBottom: '1rem' }}>
            <h2 style={{ marginTop: 0 }}>Emergency Helplines</h2>
            {CONTACTS.map(([k, num, desc]) => (
              <div className="dose" key={num} style={{ alignItems: 'center' }}>
                <div>
                  <strong>{t(k)}</strong>
                  <div className="muted" style={{ fontSize: '0.85rem' }}>{desc}</div>
                </div>
                <a className="btn ghost small" href={`tel:${num}`}>
                  <Phone size={14} /> {num}
                </a>
              </div>
            ))}
            {user.caregiverPhone && (
              <div className="dose" style={{ alignItems: 'center' }}>
                <div>
                  <strong>{t('myCaregiver')}</strong>
                  <div className="muted" style={{ fontSize: '0.85rem' }}>Family Caregiver Speed-dial</div>
                </div>
                <a className="btn ghost small" href={`tel:${user.caregiverPhone}`}>
                  <Phone size={14} /> {user.caregiverPhone}
                </a>
              </div>
            )}
          </div>

          {/* First Aid Guidance with Audio */}
          <div className="panel">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0 }}>{t('firstAid')}</h2>
              {aid && <ListenButton text={aid.steps[lang]} langCode={langInfo.speech} />}
            </div>
            <p className="muted" style={{ fontSize: '0.85rem', margin: '0.3rem 0 0.8rem' }}>
              Simple visual first aid actions until medical help arrives.
            </p>
            <div className="tabs" style={{ marginBottom: '0.75rem' }}>
              {FIRST_AID.map((f, i) => (
                <button
                  key={i}
                  className={i === openAid ? 'on' : ''}
                  onClick={() => setOpenAid(i)}
                  lang={lang}
                >
                  {f.title[lang]}
                </button>
              ))}
            </div>
            <div style={{ background: '#F8FAFC', padding: '1rem', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
              <h4 style={{ margin: '0 0 0.5rem', color: '#1E293B' }}>{aid.title[lang]}</h4>
              <p lang={lang} style={{ fontSize: '1rem', lineHeight: '1.5', margin: 0 }}>
                {aid.steps[lang]}
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
