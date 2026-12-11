import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import LangSwitch from '../components/LangSwitch.jsx';

export function PolicyBody() {
  const { t } = useApp();
  return <ul className="policy">{[1, 2, 3, 4, 5, 6].map((i) => <li key={i}>{t('pol' + i)}</li>)}</ul>;
}

export default function Policy() {
  const { t } = useApp();
  return (
    <div style={{ maxWidth: 720, margin: '0 auto', padding: '2rem 1rem' }}>
      <div className="row" style={{ justifyContent: 'space-between' }}><Link to="/">← Swasthya Setu</Link><LangSwitch /></div>
      <h1 style={{ marginTop: '1.5rem' }}>{t('polTitle')}</h1>
      <PolicyBody />
    </div>
  );
}
