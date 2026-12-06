/* The three milestones under the countdown. The current one is highlighted, finished ones are ticked. */
const STEPS = [
  { key: 'before-open', label: 'Registration opens' },
  { key: 'open', label: 'Registration closes' },
  { key: 'before-fest', label: 'Festival begins' },
]
const ORDER = { 'before-open': 0, open: 1, paused: 1, 'before-fest': 2, live: 3, over: 3 }

export default function TimerSteps({ phase }) {
  const at = ORDER[phase]
  return (
    <ol className="tsteps" aria-label="Festival milestones">
      {STEPS.map((s, i) => (
        <li key={s.key} className={i < at ? 'is-done' : i === at ? 'is-now' : undefined} aria-current={i === at ? 'step' : undefined}>
          <i aria-hidden="true">{i < at ? '✓' : i + 1}</i>{s.label}
        </li>
      ))}
    </ol>
  )
}
