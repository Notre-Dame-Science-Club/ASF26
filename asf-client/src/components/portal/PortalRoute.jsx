import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../../lib/AuthContext.jsx'
import { PORTAL_INFO } from '../../lib/portals.js'

/*
  Guard for /cr-dr/dashboard and /club/dashboard. Props: portal ('crdr' | 'club'), children.
  - signed out: the matching login page
  - signed in, no record for this portal: "No ... application found" with a button to apply
  - never sends anyone to /setup: a CR/DR or club account does not need a participant profile
  Children can read the record with useAuth().memberships[portal].
*/
export default function PortalRoute({ portal, children }) {
  const { firebaseUser, loading, membershipsLoading, memberships, membershipsError, refreshMemberships } = useAuth()
  const info = PORTAL_INFO[portal]
  if (loading || membershipsLoading) return <section className="wrap narrow"><p className="panel muted" role="status">Loading</p></section>
  if (!firebaseUser) return <Navigate to={info.login} replace />
  if (membershipsError || !memberships) return (
    <section className="wrap panel narrow">
      <p className="err" role="alert">{membershipsError || 'Could not load your account.'}</p>
      <div className="row"><button className="btn" onClick={refreshMemberships}>Retry</button></div>
    </section>
  )
  if (!memberships[portal]) return (
    <section className="wrap panel narrow nofound">
      <p className="kicker">{info.short}</p>
      <h1 className="h3">No {info.short} application found</h1>
      <p className="muted">This Google account ({firebaseUser.email}) has not applied as {portal === 'crdr' ? 'a CR or DR' : 'a Club Partner'}. Apply first, or log in with the Google account you used to apply.</p>
      <div className="row">
        <Link to={info.join} className="btn">Apply now</Link>
        <Link to="/start" className="btn btn--ghost">Choose another role</Link>
        <Link to="/" className="btn btn--ghost">Back to home</Link>
      </div>
    </section>
  )
  return children
}
