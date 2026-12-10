import { Link } from 'react-router-dom'
import { Cta } from '../EventInfo.jsx'
import TrackList from '../TrackList.jsx'
import useRegister from '../../lib/useRegister.js'
import { teamLabel, modeLabel, feeLabel, prizeLabel } from '../../data/events.js'

/* One event inside the orbit panel: a header that opens to a short summary and the register button. */
export default function OrbitEvent({ event: e, loaded, open, onToggle }) {
  const register = useRegister(e.live)
  const fee = feeLabel(e.live ? e.live.registrationFee : e.fee)
  const highlight = e.judging ? `Judged on ${e.judging.charAt(0).toLowerCase()}${e.judging.slice(1)}` : e.rules?.[0]
  const panelId = `orbit-ev-${e.id}`
  return (
    <li className={`oev${open ? ' is-open' : ''}`}>
      <button type="button" className="oev__head" aria-expanded={open} aria-controls={panelId} onClick={onToggle}>
        <span>{e.name}{e.sub ? <span className="oev__sub"> ({e.sub})</span> : null}</span>
      </button>
      {open && (
        <div className="oev__body" id={panelId}>
          <ul className="oev__tags" aria-label="Event facts">
            <li>{teamLabel(e.team)}</li>
            <li>{modeLabel(e.mode)}</li>
            <li>{fee}</li>
          </ul>
          <p className="oev__about">{e.about}</p>
          <p className="oev__prize muted">{prizeLabel(e)}</p>
          {e.tracks && <TrackList event={e} liveTracks={e.liveTracks} loaded={loaded} />}
          {highlight && <ul className="bullets"><li>{highlight}</li></ul>}
          <div className="oev__actions">
            {!e.tracks && <Cta e={e} live={e.live} loaded={loaded} onRegister={register} />}
            <Link to={`/events/${e.id}`} className="oev__more">Full rules and details</Link>
          </div>
        </div>
      )}
    </li>
  )
}
