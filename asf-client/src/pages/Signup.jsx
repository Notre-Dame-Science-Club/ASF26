import { Link } from 'react-router-dom'
import PageHead from '../components/PageHead.jsx'
import GoogleButton from '../components/GoogleButton.jsx'
import PortalGate from '../components/portal/PortalGate.jsx'

export default function Signup() {
  return (
    <>
      <PageHead kicker="Sign up" title="Create your account" lede="Sign up with your Google account, then fill in your profile. You can register for events from your dashboard." noindex />
      {/* The participant portal gates new sign-ups: "will start soon" / "closed" cards replace the button. */}
      <PortalGate portal="participant">
        <section className="wrap panel narrow">
          <GoogleButton label="Sign up with Google" />
          <div className="row"><Link className="btn" to="/signup/phone">Sign Up with Phone Number</Link></div>
          <p className="muted">Already have an account? <Link to="/login">Log in</Link></p>
        </section>
      </PortalGate>
    </>
  )
}
