import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../lib/AuthContext.jsx'
import { getMyCrdrApplication } from '../../lib/api.js'
import PortalGate from '../portal/PortalGate.jsx'
import GoogleButton from '../GoogleButton.jsx'
import ApplicationCard from './ApplicationCard.jsx'
import CrdrForm from './CrdrForm.jsx'

/*
  The form area of /join/cr-dr (id="apply"). Order of checks:
    already applied  -> summary and status (shown in every portal state: people who applied can always see it)
    Soon / Closed    -> PortalGate card, no form
    signed out       -> "Continue with Google to apply"
    signed in        -> the form
  Signing in here never creates or asks for a participant profile.
*/
export default function CrdrApply() {
  const { firebaseUser, loading } = useAuth()
  const [mine, setMine] = useState(undefined)   // undefined = loading, null = none
  const [err, setErr] = useState('')
  const uid = firebaseUser?.uid

  useEffect(() => {
    if (!uid) { setMine(undefined); setErr(''); return }
    let live = true
    getMyCrdrApplication().then((r) => { if (live) { setMine(r.data || null); setErr('') } }).catch((e) => { if (live) setErr(e.message) })
    return () => { live = false }
  }, [uid])

  let body
  if (loading || (uid && mine === undefined && !err)) body = <p className="panel muted" role="status">Loading</p>
  else if (mine) body = (
    <>
      <ApplicationCard app={mine} />
      <div className="row"><Link to="/cr-dr/dashboard" className="btn">Open my dashboard</Link></div>
    </>
  )
  else body = (
    <PortalGate portal="crdr">
      {!firebaseUser ? (
        <div className="panel crdr__signin">
          <h2 className="h3">Apply with your Google account</h2>
          <p className="muted">We use your Google account to verify your email address and to show you your application status. You do not need a participant profile.</p>
          <GoogleButton label="Continue with Google to apply" redirectTo="/join/cr-dr#apply" />
        </div>
      ) : (
        <>
          {err && <p className="err" role="alert">Could not check for an earlier application: {err}</p>}
          <CrdrForm email={firebaseUser.email} />
        </>
      )}
    </PortalGate>
  )

  return <section className="wrap narrow crdr__apply" id="apply" aria-label="Application">{body}</section>
}
