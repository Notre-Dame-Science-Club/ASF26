import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import PageHead from '../components/PageHead.jsx'
import { getVerification } from '../lib/api.js'

/* Step 14C: page behind the QR code on the confirmation PDF. Public, shows only a first name, the pass and a count. */
export default function Verify() {
  const { code } = useParams()
  const [state, setState] = useState({ loading: true })

  useEffect(() => {
    let live = true
    getVerification(code)
      .then((r) => { if (live) setState({ data: r.data }) })
      .catch((e) => { if (live) setState({ error: e.status === 429 ? 'Too many checks from this connection. Please wait a few minutes.' : 'Could not check this code right now. Try again.' }) })
    return () => { live = false }
  }, [code])

  const d = state.data
  return (
    <>
      <PageHead kicker="Verify" title="Registration check" lede="Checks a participant code from a confirmation PDF." noindex />
      <section className="wrap">
        {state.loading && <p className="panel muted" role="status">Checking</p>}
        {state.error && <p className="err" role="alert">{state.error}</p>}
        {d && d.valid && (
          <div className="panel" role="status">
            <h2 className="h3">Valid participant</h2>
            <dl className="review">
              <div><dt>Participant code</dt><dd>{d.code}</dd></div>
              {d.firstName && <div><dt>First name</dt><dd>{d.firstName}</dd></div>}
              <div><dt>Pass</dt><dd>{d.passType === 'full' ? 'Full Pass' : 'Limited Pass'}</dd></div>
              <div><dt>Confirmed events</dt><dd>{d.eventCount}</dd></div>
            </dl>
            <p className="muted">Check the name against an ID at the entrance. This page shows nothing else about the person.</p>
          </div>
        )}
        {d && !d.valid && (
          <div className="panel" role="status">
            <h2 className="h3">Code not found</h2>
            <p>No participant matches this code. Check that it was typed or scanned correctly.</p>
            <p><Link to="/">Back to the festival site</Link></p>
          </div>
        )}
      </section>
    </>
  )
}
