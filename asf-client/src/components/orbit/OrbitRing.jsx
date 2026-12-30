import SegmentLogo from '../SegmentLogo.jsx'

/* The ring of segments around the active segment's logo. Nodes are placed evenly, starting at the top. */
export default function OrbitRing({ segments, activeId, onSelect }) {
  const n = segments.length
  const R = 39                                   // ring radius, % of the box
  const chord = 2 * R * Math.sin(Math.PI / Math.max(n, 3))
  const size = Math.min(27, chord * 0.9)         // node diameter, % of the box
  const active = segments.find((s) => s.id === activeId) || segments[0]
  const index = Math.max(0, segments.indexOf(active))

  return (
    <div className="orbit__ring">
      <span className="orbit__track" aria-hidden="true" />
      <div className="orbit__core" aria-hidden="true">
        {active.logoUrl && <SegmentLogo key={active.id} segment={active} number={index + 1} size="xl" />}
      </div>
      {segments.map((s, i) => {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / n
        const on = s.id === active.id
        return (
          <button
            key={s.id}
            type="button"
            className={`orbit__node${on ? ' is-on' : ''}${s.logoUrl ? ' has-logo' : ''}`}
            style={{ left: `${50 + R * Math.cos(a)}%`, top: `${50 + R * Math.sin(a)}%`, width: `${size}%` }}
            aria-pressed={on}
            onClick={() => onSelect(s.id)}
          >
            {s.logoUrl && <img className="orbit__logo" src={s.logoUrl} alt="" onError={(ev) => { ev.currentTarget.style.display = 'none' }} />}
            <span>{s.name}</span>
          </button>
        )
      })}
    </div>
  )
}

