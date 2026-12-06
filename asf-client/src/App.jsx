import { useEffect } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import DotField from './components/DotField.jsx'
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
import ProfileSetup from './pages/ProfileSetup.jsx'
import Dashboard from './pages/Dashboard.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import RedirectKeepHash from './components/RedirectKeepHash.jsx'

function ScrollTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    const target = hash && document.getElementById(decodeURIComponent(hash.slice(1)))
    if (target) target.scrollIntoView(); else window.scrollTo(0, 0)
  }, [pathname, hash])
  return null
}

export default function App() {
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <DotField />
      <ScrollTop />
      <Navbar />
      <main id="main">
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
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/setup" element={<ProfileSetup />} />
          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
      <Footer />
    </>
  )
}
