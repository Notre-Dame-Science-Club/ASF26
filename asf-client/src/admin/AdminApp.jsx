import { Navigate, Route, Routes } from 'react-router-dom'
import '../styles/admin.css'
import { ToastProvider } from './ui/Toast.jsx'
import RequireAdmin from './RequireAdmin.jsx'
import AdminLayout from './layout/AdminLayout.jsx'
import AdminLogin from './pages/AdminLogin.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Portals from './pages/Portals.jsx'
import Settings from './pages/Settings.jsx'
import Emails from './pages/Emails.jsx'
import AuditLog from './pages/AuditLog.jsx'
import Registrations from './pages/Registrations.jsx'
import RegistrationStats from './pages/RegistrationStats.jsx'
import Schedule from './pages/Schedule.jsx'
import Committee from './pages/Committee.jsx'
import About from './pages/About.jsx'
import Participants from './pages/Participants.jsx'
import Submissions from './pages/Submissions.jsx'
import Rounds from './pages/Rounds.jsx'
import Promoters from './pages/Promoters.jsx'
import BulkBatches from './pages/BulkBatches.jsx'
import PassesPayments from './pages/passes/PassesPayments.jsx'
import Applications from './pages/applications/Applications.jsx'
import Segments from './pages/content/Segments.jsx'
import Events from './pages/content/Events.jsx'
import useAdminChrome from './layout/useAdminPageChrome.js'

/* Mounted at /admin/* and loaded lazily (see App.jsx), so visitors never download any of this. */
export default function AdminApp() {
  useAdminChrome()
  return (
    <ToastProvider>
      <Routes>
        <Route path="login" element={<AdminLogin />} />
        <Route element={<RequireAdmin />}>
          <Route element={<AdminLayout />}>
            <Route index element={<><Dashboard /><RegistrationStats /></>} />
            <Route path="portals" element={<Portals />} />
            <Route path="settings" element={<Settings />} />
            <Route path="emails" element={<Emails />} />
            <Route path="audit" element={<AuditLog />} />
            <Route path="applications/crdr" element={<Applications key="crdr" portal="crdr" />} />
            <Route path="applications/club" element={<Applications key="club" portal="club" />} />
            <Route path="registrations" element={<Registrations />} />
            <Route path="passes" element={<PassesPayments />} />
            <Route path="schedule" element={<Schedule />} />
            <Route path="committee" element={<Committee />} />
            <Route path="about" element={<About />} />
            <Route path="participants" element={<Participants />} />
            <Route path="submissions" element={<Submissions />} />
            <Route path="rounds" element={<Rounds />} />
            <Route path="promoters" element={<Promoters />} />
            <Route path="bulk-batches" element={<BulkBatches />} />
            <Route path="segments" element={<Segments />} />
            <Route path="events" element={<Events />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Route>
        </Route>
      </Routes>
    </ToastProvider>
  )
}
