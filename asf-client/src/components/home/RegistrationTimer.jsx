import '../../styles/timer.css'
import Countdown from './Countdown.jsx'
import TimerSteps from './TimerSteps.jsx'
import useNow from '../../lib/useNow.js'
import useFestSettings from '../../lib/useFestSettings.js'
import usePortals from '../../lib/usePortals.js'
import { getPhase } from '../../lib/festTimer.js'

/*
  One countdown that moves through the festival:
  registration opens -> registration closes -> festival begins.
  Registration times and state follow the Participant portal set in the admin panel (Portals screen), the same live
  feed the three cards below the hero use. Festival dates come from the admin Settings, with data/fest.js as the default.
  Until the portal feed has answered (or if it fails) the countdown falls back to the festival dates alone.
*/
export default function RegistrationTimer() {
  const tick = useNow(1000)
  const settings = useFestSettings()
  const { portals, offset, stateOf } = usePortals()
  const now = tick + offset                       // server-corrected clock, so a wrong device clock does not skew the countdown
  const p = portals.participant
  const state = stateOf('participant', now)
  const phase = state === 'unknown'
    ? getPhase(now, { ...settings, opens: '', closes: '', paused: false })
    : getPhase(now, { opens: p.opensAt, closes: p.closesAt, festStart: settings.festStart, festEnd: settings.festEnd, state })
  return (
    <section className="wrap section timer" id="countdown" data-shape="dust" aria-labelledby="timer-h">
      <p className="kicker">Countdown</p>
      <h2 className="h2" id="timer-h">{phase.label}</h2>
      {phase.target ? <Countdown ms={phase.target - now} /> : null}
      <p className="timer__cap" role="status">{phase.caption}</p>
      <TimerSteps phase={phase.key} />
    </section>
  )
}
