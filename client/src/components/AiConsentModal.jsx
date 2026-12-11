import { ShieldCheck } from 'lucide-react';

export default function AiConsentModal({ t, onYes, onNo }) {
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={t('aiConsentTitle')}>
      <div className="modal">
        <ShieldCheck color="#4A7FA7" size={32} aria-hidden />
        <h2>{t('aiConsentTitle')}</h2>
        <p>{t('aiConsentBody')}</p>
        <div className="row"><button className="btn" onClick={onYes}>{t('allow')}</button><button className="btn ghost" onClick={onNo}>{t('notNow')}</button></div>
      </div>
    </div>
  );
}
