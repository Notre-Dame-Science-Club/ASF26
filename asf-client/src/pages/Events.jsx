import { useEffect, useMemo, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import PageHead from '../components/PageHead.jsx'
import SegmentLogo from '../components/SegmentLogo.jsx'
import EventInfo from '../components/EventInfo.jsx'
import { SEGMENTS, ALL_EVENTS, CATEGORIES, CLASS_NOTE, matchKey } from '../data/events.js'
import { getSegments } from '../lib/api.js'

const MODES = [{ v: 'all', l: 'All modes' }, { v: 'onsite', l: 'On-site' }, { v: 'online', l: 'Online' }]

export default function Events() {
  const { hash } = useLocation()
  const target = decodeURIComponent(hash.slice(1))
  const oldLink = ALL_EVENTS.find((x) => x.id === target)
  const [cat, setCat] = useState('all')
  const [mode, setMode] = useState('all')
  const [live, setLive] = useState(new Map())
  const [loaded, setLoaded] = useState(false)

  // Live registration state comes from the backend; the descriptions below never depend on it.
  useEffect(() => {
    let on = true
    getSegments()
      .then((r) => {
        if (!on) return
        const m = new Map()
        for (const seg of r.data || []) for (const sub of seg.subSegments || []) m.set(matchKey(sub.name), sub)
        setLive(m)
      })
      .catch(() => {})
      .finally(() => { if (on) setLoaded(true) })
    return () => { on = false }
  }, [])

  const shown = useMemo(() => SEGMENTS.map((s) => ({
    ...s,
    events: s.events.filter((e) =>
      (mode === 'all' || e.mode === mode) &&
      (cat === 'all' || e.categories.length === 0 || e.categories.includes(cat))),
  })).filter((s) => s.events.length), [cat, mode])
  const count = shown.reduce((n, s) => n + s.events.length, 0)

  if (oldLink) return <Navigate to={`/events/${oldLink.id}`} replace />

  return (
    <>
      <PageHead kicker="Events" title="Choose your orbit"
        lede={`${ALL_EVENTS.length} events across ${SEGMENTS.length} segments. Categories follow your ${CLASS_NOTE.toLowerCase()}.`} />

      <section className="wrap filters" aria-label="Filter events">
        <div className="filters__group" role="group" aria-label="Category">
          <button type="button" className="fchip" aria-pressed={cat === 'all'} onClick={() => setCat('all')}>All categories</button>
          {CATEGORIES.map((c) => (
            <button key={c.key} type="button" className="fchip" aria-pressed={cat === c.key} onClick={() => setCat(c.key)}>{c.label} <span className="muted">{c.range.replace('Class ', '')}</span></button>
          ))}
        </div>
        <div className="filters__group" role="group" aria-label="Mode">
          {MODES.map((m) => <button key={m.v} type="button" className="fchip" aria-pressed={mode === m.v} onClick={() => setMode(m.v)}>{m.l}</button>)}
        </div>
        <nav className="filters__jump" aria-label="Jump to a segment">
          {SEGMENTS.map((s) => <a key={s.id} href={`#${s.id}`}>{s.name}</a>)}
        </nav>
        <p className="muted filters__count" aria-live="polite">Showing {count} of {ALL_EVENTS.length} events{cat !== 'all' && ' (events with no class limit are always included)'}</p>
      </section>

      {shown.map((s) => {
        const n = SEGMENTS.findIndex((x) => x.id === s.id) + 1
        return (
          <section key={s.id} id={s.id} className="wrap seg" aria-labelledby={`${s.id}-h`}>
            <div className="seg__head">
              <span className="seg__n" aria-hidden="true">{String(n).padStart(2, '0')}</span>
              <SegmentLogo segment={s} number={n} />
              <div>
                <h2 id={`${s.id}-h`} className="h2">{s.name}</h2>
                {s.sub && <p className="kicker">{s.sub}</p>}
                {s.tagline && <p className="lede">{s.tagline}</p>}
              </div>
            </div>
            {s.policy && <div className="panel ev__policy"><h3 className="h3">General materials policy</h3><p className="muted">{s.policy}</p></div>}
            <ul className="evgrid">
              {s.events.map((e) => (
                <EventInfo key={e.id} event={e} live={live.get(matchKey(e.name))} loaded={loaded} />
              ))}
            </ul>
          </section>
        )
      })}
      {count === 0 && <p className="wrap panel muted">No events match these filters.</p>}
    </>
  )
}
