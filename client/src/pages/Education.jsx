import { useState } from 'react';
import { Calendar, Baby, HeartHandshake, ShieldCheck, UserCheck } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { EDU } from './kb.js';
import ListenButton from '../components/ListenButton.jsx';

// National Immunization Programme Vaccine Schedule (India UIP)
const IMMUNIZATION_SCHEDULE = [
  { name: 'BCG, OPV 0, Hep-B birth dose', ageWeeks: 0, descKey: 'vaxDesc_0' },
  { name: 'OPV 1, Pentavalent 1, Rotavirus 1, PCV 1', ageWeeks: 6, descKey: 'vaxDesc_1' },
  { name: 'OPV 2, Pentavalent 2, Rotavirus 2', ageWeeks: 10, descKey: 'vaxDesc_2' },
  { name: 'OPV 3, Pentavalent 3, Rotavirus 3, PCV 2, fIPV 1', ageWeeks: 14, descKey: 'vaxDesc_3' },
  { name: 'MR 1 (Measles-Rubella), JE 1, Vitamin A', ageWeeks: 39, descKey: 'vaxDesc_4' },
  { name: 'MR 2, DPT 1st Booster, OPV Booster', ageWeeks: 72, descKey: 'vaxDesc_5' },
  { name: 'DPT 2nd Booster', ageWeeks: 260, descKey: 'vaxDesc_6' },
  { name: 'Tetanus & Adult Diphtheria (Td)', ageWeeks: 520, descKey: 'vaxDesc_7' }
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
    return d.toLocaleDateString(langInfo.speech);
  };

  const categories = [
    { id: 'Maternal', label: t('cat_Maternal'), icon: HeartHandshake },
    { id: 'Child', label: t('cat_Child'), icon: Baby },
    { id: 'Elderly', label: t('cat_Elderly'), icon: UserCheck },
    { id: 'Prevention', label: t('cat_Prevention'), icon: ShieldCheck }
  ];

  return (
    <>
      <div className="pagehead">
        <h1>{t('education')}</h1>
        <p className="muted">{t('eduSub')}</p>
      </div>

      <div className="tabs" style={{ marginBottom: '1.25rem' }}>
        {categories.map((c) => {
          const Icon = c.icon;
          return (
            <button
              key={c.id}
              className={cat === c.id ? 'on' : ''}
              onClick={() => { setCat(c.id); setCalcDone(false); }}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '.45rem' }}
            >
              <Icon size={16} /> {c.label}
            </button>
          );
        })}
      </div>

      {cat === 'Child' && (
        <div className="panel tint" style={{ marginBottom: '1.5rem' }} lang={lang}>
          <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: '.5rem', color: 'var(--primary-dark)' }}>
            <Calendar size={20} /> {t('immunizationCalc')} ({t('uipIndia')})
          </h3>
          <p className="muted" style={{ fontSize: '.92rem', margin: '.25rem 0 1rem' }}>
            {t('immunizationIntro')}
          </p>

          <div className="row" style={{ gap: '.75rem', alignItems: 'flex-end' }}>
            <div style={{ minWidth: '220px' }}>
              <label htmlFor="dobInput" style={{ marginTop: 0 }}>{t('dob')}</label>
              <input id="dobInput" type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
            </div>
            <button className="btn" onClick={calculateVaccines} disabled={!birthDate}>
              {t('calcVaccines')}
            </button>
          </div>

          {calcDone && birthDate && (
            <div style={{ marginTop: '1.25rem' }}>
              <h4 style={{ margin: '0 0 .6rem' }}>
                {t('vaxScheduleFor', { d: new Date(birthDate).toLocaleDateString(langInfo.speech) })}
              </h4>
              <div className="tablewrap">
                <table>
                  <thead>
                    <tr>
                      <th>{t('colAge')}</th>
                      <th>{t('colVaccines')}</th>
                      <th>{t('colDueDate')}</th>
                      <th>{t('colProtection')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {IMMUNIZATION_SCHEDULE.map((v, i) => (
                      <tr key={i}>
                        <td><b>{v.ageWeeks === 0 ? t('atBirth') : t('weeksN', { n: v.ageWeeks })}</b></td>
                        <td><span className="chip ok">{v.name}</span></td>
                        <td><strong style={{ color: 'var(--primary-dark)' }}>{getDueDate(v.ageWeeks)}</strong></td>
                        <td className="muted" style={{ fontSize: '.88rem' }}>{t(v.descKey)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {cat === 'Maternal' && (
        <div className="panel tint" style={{ marginBottom: '1.5rem' }} lang={lang}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: '.5rem' }}>
            <h3 style={{ margin: 0 }}>{t('ancTitle')}</h3>
            <ListenButton
              text={`${t('ancTitle')}. ${t('ancVisitsTitle')}: ${t('ancVisitsBody')} ${t('pregDangerTitle')}: ${t('pregDangerBody')}`}
              langCode={langInfo.speech}
            />
          </div>
          <div className="grid2" style={{ gap: '1rem', marginTop: '.5rem' }}>
            <div style={{ background: '#FFFFFF', padding: '.9rem', borderRadius: '12px', border: '1px solid var(--line)' }}>
              <h4 style={{ margin: '0 0 .35rem' }}>{t('ancVisitsTitle')}</h4>
              <p className="muted" style={{ margin: 0, fontSize: '.9rem' }}>
                {t('ancVisitsBody')}
              </p>
            </div>
            <div style={{ background: 'var(--danger-soft)', padding: '.9rem', borderRadius: '12px', border: '1px solid #FECACA' }}>
              <h4 style={{ margin: '0 0 .35rem', color: '#991B1B' }}>{t('pregDangerTitle')}</h4>
              <p style={{ margin: 0, fontSize: '.9rem', color: '#7F1D1D' }}>
                {t('pregDangerBody')}
              </p>
            </div>
          </div>
        </div>
      )}

      {cat === 'Elderly' && (
        <div className="panel tint" style={{ marginBottom: '1.5rem' }} lang={lang}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: '.5rem' }}>
            <h3 style={{ margin: 0 }}>{t('elderlyGuideTitle')}</h3>
            <ListenButton
              text={`${t('elderlyGuideTitle')}. ${t('bpSugarRoutineTitle')}: ${t('bpSugarRoutineBody')} ${t('homeSafetyTitle')}: ${t('homeSafetyBody')}`}
              langCode={langInfo.speech}
            />
          </div>
          <div className="grid2" style={{ gap: '1rem', marginTop: '.5rem' }}>
            <div style={{ background: '#FFFFFF', padding: '.9rem', borderRadius: '12px', border: '1px solid var(--line)' }}>
              <h4 style={{ margin: '0 0 .35rem' }}>{t('bpSugarRoutineTitle')}</h4>
              <p className="muted" style={{ margin: 0, fontSize: '.9rem' }}>
                {t('bpSugarRoutineBody')}
              </p>
            </div>
            <div style={{ background: '#FFFFFF', padding: '.9rem', borderRadius: '12px', border: '1px solid var(--line)' }}>
              <h4 style={{ margin: '0 0 .35rem' }}>{t('homeSafetyTitle')}</h4>
              <p className="muted" style={{ margin: 0, fontSize: '.9rem' }}>
                {t('homeSafetyBody')}
              </p>
            </div>
          </div>
        </div>
      )}

      <h3 style={{ marginTop: '1rem' }}>{t('cat_' + cat)}</h3>
      <div className="grid2">
        {EDU[cat].map((tip, i) => (
          <div className="panel" key={i} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <p lang={lang} style={{ fontSize: '1.05rem', lineHeight: '1.55', margin: '0 0 1rem' }}>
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
