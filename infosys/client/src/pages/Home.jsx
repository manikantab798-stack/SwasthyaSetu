import { useApp } from '../context/AppContext.jsx';
import Dashboard from './Dashboard.jsx';
import WorkerHome from './WorkerHome.jsx';
import DoctorHome from './DoctorHome.jsx';
import Admin from './Admin.jsx';

export default function Home() {
  const { user } = useApp();
  if (user.role === 'doctor') return <DoctorHome />;
  if (user.role === 'worker') return <WorkerHome />;
  if (user.role === 'admin') return <Admin />;
  return <Dashboard />;
}
