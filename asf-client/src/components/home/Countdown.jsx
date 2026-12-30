import { split } from '../../lib/festTimer.js'

const UNITS = [['days', 'Days'], ['hours', 'Hours'], ['minutes', 'Minutes'], ['seconds', 'Seconds']]
const pad = (n, long) => String(n).padStart(long ? 3 : 2, '0')

/* Four ticking boxes. `ms` is the time left. The ticking is hidden from screen readers; the parent announces the phase. */
export default function Countdown({ ms }) {
  const t = split(ms)
  return (
    <div className="count" aria-hidden="true">
      {UNITS.map(([k, label]) => (
        <div key={k} className="count__box">
          <b key={t[k]}>{pad(t[k], k === 'days' && t.days > 99)}</b>
          <span>{label}</span>
        </div>
      ))}
    </div>
  )
}

