import '../../styles/portals.css'
import { Link } from 'react-router-dom'
import StatusTag from './StatusTag.jsx'
import usePortals from '../../lib/usePortals.js'
import { PORTAL_INFO, portalCopy } from '../../lib/portals.js'
import { fmtDhaka } from '../../lib/festTimer.js'

const CARDS = [
  { key: 'crdr', text: 'Represent your institution or division and promote the festival.' },
  { key: 'club', text: 'Join as an Official Club Partner.' },
  { key: 'participant', text: 'Register for competitions, events and festival activities.', main: true },
]

/* Every card follows its portal's live state. */
export default function PortalCards() {
  const { portals, stateOf } = usePortals()
  return (
    <section className="wrap section portals" id="join" data-fx="join" aria-labelledby="join-h">
      <p className="kicker">Join the festival</p>
      <h2 className="h2" id="join-h">Registration <em>&amp; applications.</em></h2>
      <Link to="/how-to-join" className="entry-guide">How to register <span aria-hidden="true">↗</span></Link>
      <ul className="pcards">
        {CARDS.map((c, i) => {
          const info = PORTAL_INFO[c.key]
          const state = stateOf(c.key)
          const copy = portalCopy(c.key, state, portals[c.key], fmtDhaka)
          return (
            <li key={c.key} className={`pcard${c.main ? ' pcard--main' : ''}`} style={{ '--i': i }}>
              <div className="pcard__head"><TicketArt index={i} />
                <span className="pcard__no" aria-hidden="true">{['CR / DR','CLUB','ASF 26'][i]}</span>
                <p className="pcard__chip">{info.chip}</p>
              </div>
              <h3 className="pcard__t">{info.title}</h3>
              <p className="pcard__text">{c.text}</p>
              <div className="pcard__state">
                <p><StatusTag state={state} /> <span>{copy.line}</span></p>
                {portals[c.key].message && state !== 'unknown' && <p className="pcard__msg">{portals[c.key].message}</p>}
              </div>
              <div className="perforation" aria-hidden="true"><i/><b>18 — 20 MAR 2027</b></div>
              {copy.disabled
                ? <button type="button" className="btn pcard__btn" disabled>{copy.button}</button>
                : <Link to={info.join} className="btn pcard__btn">{copy.button}</Link>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/* Compact repeat of the three links (under "Choose your orbit"). Always clickable: the target page explains the state. */
export function PortalLinks() {
  const { stateOf } = usePortals()
  return (
    <nav className="wrap plinks" aria-label="Registration and applications">
      <p className="plinks__t">Ready to take part?</p>
      <ul>
        {['crdr', 'club', 'participant'].map((k) => (
          <li key={k}><Link to={PORTAL_INFO[k].join} className="btn btn--ghost btn--sm">{PORTAL_INFO[k].applyLabel} <StatusTag state={stateOf(k)} /></Link></li>
        ))}
      </ul>
    </nav>
  )
}

function TicketArt({index}) {
  return <svg className="af-lines" viewBox="-110 -95 220 190" fill="none" stroke="currentColor" strokeWidth=".9" aria-hidden="true">
    {Array.from({length:25},(_,i)=>{
      const r=i*3.5
      if(index===0)return <ellipse key={i} transform={'rotate('+r+')'} rx="89" ry={20+i}/>
      if(index===1)return <rect key={i} transform={'rotate('+r+')'} x={-74+i} y={-74+i} width={148-2*i} height={148-2*i} rx="14"/>
      return <ellipse key={i} transform={'rotate('+i*14.4+')'} cx="52" rx="40" ry="25"/>
    })}
  </svg>
}

