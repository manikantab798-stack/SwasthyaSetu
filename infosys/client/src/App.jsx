import { Routes, Route, Navigate } from 'react-router-dom';
import { useApp } from './context/AppContext.jsx';
import Layout from './components/Layout.jsx';
import Landing from './pages/Landing.jsx';
import Auth from './pages/Auth.jsx';
import Home from './pages/Home.jsx';
import Documents from './pages/Documents.jsx';
import Voice from './pages/Voice.jsx';
import Medications from './pages/Medications.jsx';
import Emergency from './pages/Emergency.jsx';
import Education from './pages/Education.jsx';
import Symptoms from './pages/Symptoms.jsx';
import Profile from './pages/Profile.jsx';
import Policy from './pages/Policy.jsx';
import Privacy from './pages/Privacy.jsx';
import WorkerPatients from './pages/WorkerPatients.jsx';
import WritePrescription from './pages/WritePrescription.jsx';
import VisitLog from './pages/VisitLog.jsx';
import AdminUsers from './pages/AdminUsers.jsx';

function Guard({ roles, children }) {
  const { user, booting } = useApp();
  if (booting) return <p style={{ padding: '2rem' }}>Loading…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/app" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Auth mode="login" />} />
      <Route path="/register" element={<Auth mode="register" />} />
      <Route path="/privacy-policy" element={<Policy />} />
      <Route path="/app" element={<Guard><Layout /></Guard>}>
        <Route index element={<Home />} />
        <Route path="documents" element={<Documents />} />
        <Route path="translate" element={<Navigate to="/app/documents" replace />} />
        <Route path="symptoms" element={<Symptoms />} />
        <Route path="voice" element={<Voice />} />
        <Route path="medications" element={<Medications />} />
        <Route path="emergency" element={<Emergency />} />
        <Route path="education" element={<Education />} />
        <Route path="profile" element={<Profile />} />
        <Route path="privacy" element={<Privacy />} />
        <Route path="patients" element={<Guard roles={['worker', 'doctor']}><WorkerPatients /></Guard>} />
        <Route path="visits" element={<Guard roles={['worker']}><VisitLog /></Guard>} />
        <Route path="prescribe" element={<Guard roles={['doctor']}><WritePrescription /></Guard>} />
        <Route path="users" element={<Guard roles={['admin']}><AdminUsers /></Guard>} />
        <Route path="admin" element={<Navigate to="/app" replace />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
