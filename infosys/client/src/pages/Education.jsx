import { useState } from 'react';
import { Calendar, Baby, HeartHandshake, ShieldCheck, UserCheck, CheckCircle2, ChevronRight, Activity } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { EDU } from './kb.js';
import ListenButton from '../components/ListenButton.jsx';

// National Immunization Programme Vaccine Schedule (India UIP)
const IMMUNIZATION_SCHEDULE = [
  { name: 'BCG, OPV 0, Hep-B birth dose', ageWeeks: 0, desc: 'At birth: Protects against severe TB, Polio, and Hepatitis B.' },
  { name: 'OPV 1, Pentavalent 1, Rotavirus 1, PCV 1', ageWeeks: 6, desc: '6 Weeks: Diphtheria, Pertussis, Tetanus, Hep-B, Hib, Diarrhea, Pneumonia.' },
  { name: 'OPV 2, Pentavalent 2, Rotavirus 2', ageWeeks: 10, desc: '10 Weeks: Second dose of primary immunizations.' },
  { name: 'OPV 3, Pentavalent 3, Rotavirus 3, PCV 2, fIPV 1', ageWeeks: 14, desc: '14 Weeks: Third dose completing primary series.' },
  { name: 'MR 1 (Measles-Rubella), JE 1, Vitamin A', ageWeeks: 39, desc: '9-12 Months: Protects against Measles, Rubella, and night blindness.' },
  { name: 'MR 2, DPT 1st Booster, OPV Booster', ageWeeks: 72, desc: '16-24 Months: Booster protection for toddlers.' },
  { name: 'DPT 2nd Booster', ageWeeks: 260, desc: '5-6 Years: School-entry booster before primary school.' },
  { name: 'Tetanus & Adult Diphtheria (Td)', ageWeeks: 520, desc: '10 & 16 Years: Adolescent tetanus protection.' }
];

export default function Education() {
  const { t, lang, langInfo } = useApp();
  const [cat, setCat] = useState('Maternal');
  const [birthDate, setBirthDate] = useState('');
  const [calcDone, setCalcDone] = useState(false);

  const calculateVaccines = () => {
    if (!birthDate) return;
    setCalcDone(true);
  };

  const getDueDate = (weeks) => {
    if (!birthDate) return '';
    const d = new Date(birthDate);
    d.setDate(d.getDate() + weeks * 7);
    return d.toLocaleDateString();
  };

  const categories = [
    { id: 'Maternal', label: 'Maternal Health', icon: HeartHandshake },
    { id: 'Child', label: 'Child Healthcare', icon: Baby },
    { id: 'Elderly', label: 'Elderly Care', icon: UserCheck },
    { id: 'Prevention', label: 'Preventive Health', icon: ShieldCheck }
  ];

  return (
    <>
      <div className="pagehead">
        <h1>{t('education')}</h1>
        <p className="muted">{t('eduSub')}</p>
      </div>

      {/* Category Tabs */}
      <div className="tabs" style={{ marginBottom: '1.25rem' }}>
        {categories.map((c) => {
          const Icon = c.icon;
          return (
            <button
              key={c.id}
              className={cat === c.id ? 'on' : ''}
              onClick={() => { setCat(c.id); setCalcDone(false); }}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
            >
              <Icon size={16} /> {c.label}
            </button>
          );
        })}
      </div>

      {/* Child Healthcare: Includes Interactive UIP Immunization Schedule Calculator */}
      {cat === 'Child' && (
        <div className="panel" style={{ marginBottom: '1.5rem', background: '#F0F9FF', borderColor: '#BAE6FD' }}>
          <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#0369A1' }}>
            <Calendar size={20} /> {t('immunizationCalc')} (Universal Immunization Programme)
          </h3>
          <p className="muted" style={{ fontSize: '0.9rem', margin: '0.25rem 0 1rem' }}>
            Enter your child's date of birth to calculate exact immunization dates for government health centres (PHC / Anganwadi).
          </p>

          <div className="row" style={{ gap: '0.75rem', flexWrap: 'wrap' }}>
            <div>
              <label htmlFor="dobInput" style={{ marginTop: 0, fontSize: '0.85rem' }}>{t('dob')}</label>
              <input
                id="dobInput"
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                style={{ padding: '0.4rem 0.6rem' }}
              />
            </div>
            <div style={{ alignSelf: 'flex-end' }}>
              <button className="btn" onClick={calculateVaccines} disabled={!birthDate}>
                {t('calcVaccines')}
              </button>
            </div>
          </div>

          {calcDone && birthDate && (
            <div style={{ marginTop: '1.25rem' }}>
              <h4 style={{ margin: '0 0 0.5rem' }}>Vaccination Timeline for Child (Born: {new Date(birthDate).toLocaleDateString()}):</h4>
              <div className="tablewrap">
                <table>
                  <thead>
                    <tr>
                      <th>Recommended Age</th>
                      <th>Vaccines Given</th>
                      <th>Expected Due Date</th>
                      <th>Purpose & Protection</th>
                    </tr>
                  </thead>
                  <tbody>
                    {IMMUNIZATION_SCHEDULE.map((v, i) => (
                      <tr key={i}>
                        <td><b>{v.ageWeeks === 0 ? 'At Birth' : `${v.ageWeeks} Weeks (${Math.round(v.ageWeeks / 4.3)} months)`}</b></td>
                        <td><span className="chip ok" style={{ fontSize: '0.8rem' }}>{v.name}</span></td>
                        <td><strong style={{ color: '#0284C7' }}>{getDueDate(v.ageWeeks)}</strong></td>
                        <td className="muted" style={{ fontSize: '0.85rem' }}>{v.desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Maternal Health Guidance Details */}
      {cat === 'Maternal' && (
        <div className="panel tint" style={{ marginBottom: '1.5rem' }}>
          <h3>Antenatal Care (ANC) & Janani Suraksha Guidelines</h3>
          <div className="grid2" style={{ gap: '1rem', marginTop: '0.5rem' }}>
            <div style={{ background: '#FFFFFF', padding: '0.8rem', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
              <h4 style={{ margin: '0 0 0.3rem', color: '#1E293B' }}>4 Mandatory ANC Visits</h4>
              <p className="muted" style={{ margin: 0, fontSize: '0.85rem' }}>
                Visit 1: Within 12 weeks · Visit 2: 14-26 weeks · Visit 3: 28-34 weeks · Visit 4: 36 weeks to delivery. Free IFA iron tablets and calcium provided at all PHCs.
              </p>
            </div>
            <div style={{ background: '#FFFFFF', padding: '0.8rem', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
              <h4 style={{ margin: '0 0 0.3rem', color: '#B91C1C' }}>Danger Signs in Pregnancy</h4>
              <p className="muted" style={{ margin: 0, fontSize: '0.85rem' }}>
                Vaginal bleeding, persistent severe headache, visual blurriness, or decreased fetal kicking. Call 102/108 immediately and reach the nearest Community Health Centre.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Elderly Care Guidelines */}
      {cat === 'Elderly' && (
        <div className="panel tint" style={{ marginBottom: '1.5rem' }}>
          <h3>Chronic Disease Management & Fall Prevention</h3>
          <div className="grid2" style={{ gap: '1rem', marginTop: '0.5rem' }}>
            <div style={{ background: '#FFFFFF', padding: '0.8rem', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
              <h4 style={{ margin: '0 0 0.3rem', color: '#1E293B' }}>Blood Pressure & Sugar Routine</h4>
              <p className="muted" style={{ margin: 0, fontSize: '0.85rem' }}>
                Take BP and sugar medicines at the same time every day. Never stop medicines even if feeling well. Have ASHA worker check BP monthly.
              </p>
            </div>
            <div style={{ background: '#FFFFFF', padding: '0.8rem', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
              <h4 style={{ margin: '0 0 0.3rem', color: '#1E293B' }}>Home Safety & Vision</h4>
              <p className="muted" style={{ margin: 0, fontSize: '0.85rem' }}>
                Keep pathways well-lit at night. Use non-slip footwear. Get eyes checked for cataract at government eye camps annually.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Educational Cards with Audio Narration */}
      <h3 style={{ marginTop: '1rem' }}>Key Health Guidelines & Everyday Advice</h3>
      <div className="grid2">
        {EDU[cat].map((tip, i) => (
          <div className="panel" key={i} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <p lang={lang} style={{ fontSize: '1.05rem', lineHeight: '1.5', margin: '0 0 1rem' }}>
              {tip[lang]}
            </p>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <ListenButton text={tip[lang]} langCode={langInfo.speech} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
