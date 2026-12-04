import { Link } from 'react-router-dom'
import PageHead from '../components/PageHead.jsx'
import GoogleButton from '../components/GoogleButton.jsx'

export default function Signup() {
  return (
    <>
      <PageHead kicker="Sign up" title="Create your account" lede="Sign up with your Google account, then fill in your profile. You can register for events from your dashboard." />
      <section className="wrap panel narrow">
        <GoogleButton label="Sign up with Google" />
        <p className="muted">Already have an account? <Link to="/login">Log in</Link></p>
      </section>
    </>
  )
}
