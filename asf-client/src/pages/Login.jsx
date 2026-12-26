import { Link } from 'react-router-dom'
import PageHead from '../components/PageHead.jsx'
import GoogleButton from '../components/GoogleButton.jsx'

export default function Login() {
  return (
    <>
      <PageHead kicker="Login" title="Log in to your account" noindex />
      <section className="wrap panel narrow">
        <p className="muted">Log in with your Google account. Google verifies your email, so your teammates can add you by it.</p>
        <GoogleButton label="Continue with Google" />
        <div className="row"><Link className="btn" to="/login/phone">Login with Phone Number</Link></div>
        <p className="muted">New here? <Link to="/signup">Sign up</Link></p>
      </section>
    </>
  )
}
