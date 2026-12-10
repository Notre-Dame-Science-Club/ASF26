import { Link, Navigate } from 'react-router-dom'
import PageHead from '../../components/PageHead.jsx'
import GoogleButton from '../../components/GoogleButton.jsx'
import { useAuth } from '../../lib/AuthContext.jsx'
import { PORTAL_INFO } from '../../lib/portals.js'

/*
  /login/cr-dr and /login/club-partner. Same Google sign-in as everywhere (one Firebase project).
  Signing in here goes to that portal's dashboard and never asks for a participant profile.
  Already signed in: straight to the dashboard (which says "No ... application found" if there is none).
*/
export default function LoginPortal({ portal }) {
  const info = PORTAL_INFO[portal]
  const { firebaseUser, loading } = useAuth()
  if (!loading && firebaseUser) return <Navigate to={info.dashboard} replace />
  return (
    <>
      <PageHead kicker={`Login | ${info.short}`} title={`${info.short} login`} lede="Log in with the Google account you used to apply. Your application status and, after approval, your promo code are in your dashboard." noindex />
      <section className="wrap panel narrow">
        <GoogleButton label="Continue with Google" redirectTo={info.dashboard} />
        <p className="muted">Have not applied yet? <Link to={info.join}>{info.applyLabel}</Link></p>
        <p className="muted">Looking for the participant login? <Link to="/login">Login as Participant</Link></p>
      </section>
    </>
  )
}
