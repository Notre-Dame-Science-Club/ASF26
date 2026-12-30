import { lazy, Suspense, useEffect } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import { attachDepth } from './components/fx/attachDepth.js'
import FxField from './components/fx/FxField.jsx'
import Navbar from './components/Navbar.jsx'
import Footer from './components/Footer.jsx'
import Home from './pages/Home.jsx'
import About from './pages/About.jsx'
import Segments from './pages/Segments.jsx'
import Schedule from './pages/Schedule.jsx'
import Committee from './pages/Committee.jsx'
import EventDetail from './pages/EventDetail.jsx'
import HowToJoin from './pages/HowToJoin.jsx'
import Faq from './pages/Faq.jsx'
import Login from './pages/Login.jsx'
import Signup from './pages/Signup.jsx'
import PhoneLogin from './pages/PhoneLogin.jsx'
import PhoneVerify from './pages/PhoneVerify.jsx'
import PhoneSignup from './pages/PhoneSignup.jsx'
import ProfileSetup from './pages/ProfileSetup.jsx'
import Dashboard from './pages/Dashboard.jsx'
import ChooseRole from './pages/ChooseRole.jsx'
import Verify from './pages/Verify.jsx'
import PaymentResult from './pages/PaymentResult.jsx'
import JoinCrDr from './pages/join/JoinCrDr.jsx'
import JoinClub from './pages/join/JoinClub.jsx'
import LoginPortal from './pages/portal/LoginPortal.jsx'
import PortalDashboard from './pages/portal/PortalDashboard.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import PortalRoute from './components/portal/PortalRoute.jsx'
import RedirectKeepHash from './components/RedirectKeepHash.jsx'
import { captureCodeFromUrl } from './lib/promo.js'

// The admin panel is its own chunk: visitors never download it.
const AdminApp = lazy(() => import('./admin/AdminApp.jsx'))

function ScrollTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    const target = hash && document.getElementById(decodeURIComponent(hash.slice(1)))
    if (target) target.scrollIntoView(); else window.scrollTo(0, 0)
  }, [pathname, hash])
  return null
}

export default function App() {
  const { pathname, search } = useLocation()
  useEffect(() => { if (search) captureCodeFromUrl(search) }, [search]) // ?code=ASF-XXXXXXXX on any page
  useEffect(() => attachDepth(document.querySelector('main#main:is(.af-front,.af-inside)')), [pathname])
  // /admin has its own layout: no public navbar, footer or animated background.
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return (
    <Suspense fallback={<p role="status" style={{ padding: '2rem', color: '#e0bcc0' }}>Loading admin panel</p>}>
      <Routes><Route path="/admin/*" element={<AdminApp />} /></Routes>
    </Suspense>
  )
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      {pathname !== '/' && <FxField />}
      <ScrollTop />
      <Navbar />
      <main id="main" className={pathname === '/' ? 'af-front' : 'af-inside'}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/segments" element={<Segments />} />
          <Route path="/schedule" element={<Schedule />} />
          <Route path="/about" element={<About />} />
          <Route path="/committee" element={<Committee />} />
          <Route path="/events/:eventId" element={<EventDetail />} />
          <Route path="/how-to-join" element={<HowToJoin />} />
          <Route path="/faq" element={<Faq />} />
          {/* Old addresses still work */}
          <Route path="/events" element={<RedirectKeepHash to="/segments" />} />
          <Route path="/story" element={<RedirectKeepHash to="/about" />} />
          <Route path="/rules" element={<RedirectKeepHash to="/about" />} />
          <Route path="/join/cr-dr" element={<JoinCrDr />} />
          <Route path="/join/club-partner" element={<JoinClub />} />
          <Route path="/login/cr-dr" element={<LoginPortal portal="crdr" />} />
          <Route path="/login/club-partner" element={<LoginPortal portal="club" />} />
          <Route path="/cr-dr/dashboard" element={<PortalRoute portal="crdr"><PortalDashboard portal="crdr" /></PortalRoute>} />
          <Route path="/club/dashboard" element={<PortalRoute portal="club"><PortalDashboard portal="club" /></PortalRoute>} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/login/phone" element={<PhoneLogin />} />
          <Route path="/login/phone/verify" element={<PhoneVerify />} />
          <Route path="/signup/phone" element={<PhoneSignup />} />
          <Route path="/setup" element={<ProfileSetup />} />
          <Route path="/start" element={<ChooseRole />} />
          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/dashboard/payment/result" element={<ProtectedRoute><PaymentResult /></ProtectedRoute>} />
          <Route path="/verify/:code" element={<Verify />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
      <Footer />
    </>
  )
}

