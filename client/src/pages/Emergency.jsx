import { useState, useEffect } from 'react';
import { Phone, Send, Navigation, AlertTriangle, ShieldAlert, Building2 } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { FIRST_AID } from './kb.js';
import ListenButton from '../components/ListenButton.jsx';
import { http, errMsg } from '../services/api.js';

const CONTACTS = [
  ['cAmbulance', '108', 'cAmbulanceDesc'],
  ['cMother', '102', 'cMotherDesc'],
  ['cNational', '112', 'cNationalDesc'],
  ['cHealth', '104', 'cHealthDesc'],
  ['cWomen', '181', 'cWomenDesc']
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
        notify(t('dispatchPrepared'));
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
      <div className="sos">
        <div>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: '.5rem' }}>
            <ShieldAlert size={28} /> {t('emergency')} · 108
          </h2>
          <p style={{ margin: '.25rem 0 0', color: '#FEE2E2' }}>{t('emergencyHelpSub')}</p>
        </div>
        <div className="row" style={{ gap: '.65rem' }}>
          <a className="btn light" href="tel:108"><Phone size={18} /> {t('callAmbulance')}</a>
          <button
            className="btn ghost"
            onClick={triggerAmbulanceDispatch}
            disabled={dispatching}
            style={{ background: 'rgba(255,255,255,0.14)', color: '#FFFFFF', borderColor: 'rgba(255,255,255,0.5)' }}
          >
            <Send size={18} /> {dispatching ? t('wait') : t('dispatchAmbulance')}
          </button>
        </div>
      </div>

      {dispatchInfo && (
        <div className="panel" style={{ marginTop: '1rem', background: 'var(--danger-soft)', borderColor: '#F87171' }}>
          <h3 style={{ color: '#991B1B', marginTop: 0, display: 'flex', alignItems: 'center', gap: '.5rem' }}>
            <AlertTriangle size={20} color="#C81E1E" /> {t('dispatchReadyTitle')}
          </h3>
          <pre style={{ whiteSpace: 'pre-wrap', background: '#FFFFFF', padding: '.85rem', borderRadius: '10px', fontSize: '.9rem', border: '1px solid #FECACA', margin: '0 0 .75rem' }}>
            {dispatchInfo.message}
          </pre>
          <div className="row" style={{ gap: '.65rem' }}>
            <a className="btn danger small" href={dispatchInfo.smsUrl}>
              <Phone size={15} /> {t('sendSms108')}
            </a>
            <a className="btn ok small" href={dispatchInfo.whatsappUrl} target="_blank" rel="noopener noreferrer" style={{ background: '#16A34A', borderColor: '#16A34A' }}>
              <Send size={15} /> WhatsApp
            </a>
            <button className="btn ghost small" onClick={() => setDispatchInfo(null)}>{t('close')}</button>
          </div>
        </div>
      )}

      <div className="grid2" style={{ marginTop: '1.25rem', alignItems: 'start' }}>
        <div className="panel">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: '.75rem' }}>
            <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '.5rem' }}>
              <Building2 size={22} color="var(--primary)" /> {t('phcLocator')}
            </h2>
          </div>

          <div className="grid2" style={{ gap: '.6rem', marginBottom: '.9rem' }}>
            <select value={selDistrict} onChange={(e) => setSelDistrict(e.target.value)} aria-label={t('district')}>
              {districts.map((d) => <option key={d} value={d}>{d === 'All Districts' ? t('allDistricts') : d}</option>)}
            </select>
            <select value={selType} onChange={(e) => setSelType(e.target.value)} aria-label="Facility type">
              <option value="all">{t('allTypes')}</option>
              <option value="PHC">{t('typePhc')}</option>
              <option value="CHC">{t('typeChc')}</option>
              <option value="District Hospital">{t('typeDistrictHospital')}</option>
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '.8rem' }}>
            {facilities.map((fac) => (
              <div key={fac.id} style={{ border: '1px solid var(--line)', borderRadius: '14px', padding: '.95rem', background: 'var(--paper)' }}>
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div style={{ flex: 1 }}>
                    <h4 style={{ margin: 0, fontSize: '1.05rem' }}>{fac.name}</h4>
                    <p className="muted" style={{ margin: '.25rem 0', fontSize: '.88rem' }}>
                      {fac.village}, {fac.mandal}, {fac.district} · <b>{t('awayKm', { km: fac.distanceKm })}</b>
                    </p>
                    <p style={{ margin: '.2rem 0', fontSize: '.88rem' }}>
                      <b>{t('doctorLbl')}:</b> {fac.doctorOnDuty} · <b>{t('bedsLabel')}:</b> {fac.beds}
                    </p>
                  </div>
                  <span className={`chip ${fac.type === 'District Hospital' ? 'ok' : 'mid'}`}>{fac.type}</span>
                </div>

                <div className="row" style={{ gap: '.35rem', margin: '.55rem 0' }}>
                  {fac.services.map((srv, idx) => (
                    <span key={idx} className="chip" style={{ background: '#FFFFFF', border: '1px solid var(--line)', fontSize: '.76rem' }}>
                      ✓ {srv}
                    </span>
                  ))}
                </div>

                <div className="row" style={{ marginTop: '.65rem', gap: '.5rem' }}>
                  <a className="btn small" href={`tel:${fac.phone}`}>
                    <Phone size={14} /> {fac.phone}
                  </a>
                  <a
                    className="btn ghost small"
                    href={`https://www.google.com/maps/dir/?api=1&destination=${fac.lat},${fac.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Navigation size={14} /> {t('directions')}
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="panel" style={{ marginBottom: '1rem' }}>
            <h2 style={{ marginTop: 0 }}>{t('helplinesTitle')}</h2>
            {CONTACTS.map(([k, num, descKey]) => (
              <div className="dose" key={num}>
                <div>
                  <strong>{t(k)}</strong>
                  <div className="muted" style={{ fontSize: '.86rem' }}>{t(descKey)}</div>
                </div>
                <a className="btn ghost small" href={`tel:${num}`}>
                  <Phone size={15} /> {num}
                </a>
              </div>
            ))}
            {user.caregiverPhone && (
              <div className="dose">
                <div>
                  <strong>{t('myCaregiver')}</strong>
                  <div className="muted" style={{ fontSize: '.86rem' }}>{t('caregiverNum')}</div>
                </div>
                <a className="btn accent small" href={`tel:${user.caregiverPhone}`}>
                  <Phone size={15} /> {user.caregiverPhone}
                </a>
              </div>
            )}
          </div>

          <div className="panel tint">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: '.6rem' }}>
              <h2 style={{ margin: 0 }}>{t('firstAid')}</h2>
              {aid && <ListenButton text={aid.steps[lang]} langCode={langInfo.speech} />}
            </div>
            <div className="tabs" style={{ marginBottom: '.8rem' }}>
              {FIRST_AID.map((f, i) => (
                <button key={i} className={i === openAid ? 'on' : ''} onClick={() => setOpenAid(i)} lang={lang}>
                  {f.title[lang]}
                </button>
              ))}
            </div>
            <div style={{ background: '#FFFFFF', padding: '1rem', borderRadius: '12px', border: '1px solid var(--line)' }}>
              <h4 style={{ margin: '0 0 .45rem', color: 'var(--primary-dark)' }}>{aid.title[lang]}</h4>
              <p lang={lang} style={{ fontSize: '1.02rem', lineHeight: '1.55', margin: 0 }}>{aid.steps[lang]}</p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
