import '../../styles/portals.css'
import '../../styles/timer.css'
import { Link } from 'react-router-dom'
import Countdown from '../home/Countdown.jsx'
import useNow from '../../lib/useNow.js'
import usePortals from '../../lib/usePortals.js'
import { PORTAL_INFO } from '../../lib/portals.js'
import { fmtDhaka } from '../../lib/festTimer.js'

function Soon({ portal, p, offset }) {
  const now = useNow(1000) + offset
  const opens = p.opensAt ? Date.parse(p.opensAt) : NaN
  const left = Number.isFinite(opens) ? opens - now : null
  const title = portal === 'participant' ? 'Registration will start soon' : 'Applications will start soon'
  return (
    <div className="gate gate--soon" role="status">
      <p className="kicker">Opening soon</p>
      <h2 className="h3">{title}</h2>
      {p.message && <p className="gate__msg">{p.message}</p>}
      {Number.isFinite(opens) && <>
        <p className="muted">Opens on {fmtDhaka(p.opensAt)} (Dhaka time).</p>
        {left > 0 && <Countdown ms={left} />}
      </>}
    </div>
  )
}

function Closed({ portal, p }) {
  const info = PORTAL_INFO[portal]
  const title = portal === 'participant' ? 'Registration is closed' : 'Applications are closed'
  return (
    <div className="gate gate--closed" role="status">
      <p className="kicker">Closed</p>
      <h2 className="h3">{title}</h2>
      {p.message && <p className="gate__msg">{p.message}</p>}
      <p className="muted">{portal === 'participant' ? 'If you already have an account, you can still log in.' : 'If you already applied, log in to see your status.'}</p>
      <div className="row"><Link to={info.login} className="btn btn--ghost btn--sm">{info.loginLabel}</Link></div>
    </div>
  )
}

/*
  Shows what a portal's page may show right now:
    Soon    "will start soon" card (with a countdown when an opening time is set), children are NOT rendered
    Closed  "closed" card, children are NOT rendered
    Open    the children (the form, or the sign-in button)
    unknown the children as well: the API could not be reached, the server still decides every submission
  Props: portal ('crdr' | 'club' | 'participant'), children.
*/
export default function PortalGate({ portal, children = null }) {
  const { portals, stateOf, offset } = usePortals()
  const state = stateOf(portal)
  if (state === 'coming_soon') return <Soon portal={portal} p={portals[portal]} offset={offset} />
  if (state === 'closed') return <Closed portal={portal} p={portals[portal]} />
  return children
}
