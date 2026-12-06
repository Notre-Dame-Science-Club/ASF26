import '../../styles/timer.css'
import Countdown from './Countdown.jsx'
import TimerSteps from './TimerSteps.jsx'
import useNow from '../../lib/useNow.js'
import useFestSettings from '../../lib/useFestSettings.js'
import { getPhase } from '../../lib/festTimer.js'

/*
  One countdown that moves through the festival:
  registration opens -> registration closes -> festival begins.
  Dates come from data/fest.js, or from the admin panel settings once the backend serves them.
*/
export default function RegistrationTimer() {
  const now = useNow(1000)
  const settings = useFestSettings()
  const phase = getPhase(now, settings)
  return (
    <section className="wrap section timer" data-shape="dust" aria-labelledby="timer-h">
      <p className="kicker">Countdown</p>
      <h2 className="h2" id="timer-h">{phase.label}</h2>
      {phase.target ? <Countdown ms={phase.target - now} /> : null}
      <p className="timer__cap" role="status">{phase.caption}</p>
      <TimerSteps phase={phase.key} />
    </section>
  )
}
