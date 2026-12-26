import { useEffect, useState } from 'react'
import { createInstitution } from '../lib/api.js'

/*
  Searchable institution select. The list (schools + colleges with
  EIIN) is a static file fetched only when this picker mounts, so it
  stays out of the main bundle. Picking stores the existing
  institution record named "NAME [EIIN]"; "Others" stores the typed
  name the same way.
*/
export default function InstitutionPicker({ value, onChange }) {
  const [list, setList] = useState(null)
  const [text, setText] = useState('')
  const [others, setOthers] = useState(false)
  const [otherName, setOtherName] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const q = text.trim().toLowerCase()

  useEffect(() => {
    let live = true
    fetch('/data/institutions.json')
      .then((r) => r.json())
      .then((data) => { if (live) setList(data) })
      .catch(() => { if (live) setErr('Could not load the institution list.') })
    return () => { live = false }
  }, [])

  const rank = (i) => (i.eiin.startsWith(q) ? 0 : i.name.toLowerCase().startsWith(q) ? 1 : 2)
  const results = !others && list && q.length >= 2
    ? list
        .filter((i) => i.name.toLowerCase().includes(q) || i.eiin.includes(q))
        .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
        .slice(0, 20)
    : []

  const pick = async (name) => {
    setBusy(true); setErr('')
    try {
      onChange((await createInstitution(name)).data)
      setText(''); setOthers(false); setOtherName('')
    } catch (e) { setErr(e.message) }
    setBusy(false)
  }

  return (
    <div className="form">
      {value ? (
        <>
          <p><span className="muted">Institution: </span><b>{value.name}</b></p>
          <div><button type="button" className="btn btn--ghost btn--sm" onClick={() => onChange(null)}>Change</button></div>
        </>
      ) : others ? (
        <>
          <label>Institution<input value={otherName} onChange={(e) => setOtherName(e.target.value)} autoComplete="off" /></label>
          <div className="chips">
            <button type="button" className="btn btn--ghost btn--sm" disabled={busy || otherName.trim().length < 3} onClick={() => pick(otherName.trim())}>Use this institution</button>
            <button type="button" className="btn btn--ghost btn--sm" disabled={busy} onClick={() => setOthers(false)}>Back to the list</button>
          </div>
        </>
      ) : (
        <>
          <label>Institution<input value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" placeholder="Type name or EIIN" /></label>
          {results.length > 0 && (
            <div className="chips">
              {results.map((r) => (
                <button key={r.eiin} type="button" className="btn btn--ghost btn--sm" disabled={busy} onClick={() => pick(`${r.name} [${r.eiin}]`)}>{r.name} [{r.eiin}]</button>
              ))}
            </div>
          )}
          <div><button type="button" className="btn btn--ghost btn--sm" disabled={busy} onClick={() => setOthers(true)}>Others</button></div>
        </>
      )}
      {err && <p className="err" role="alert">{err}</p>}
      <p className="muted">Pick your institution from the list so your teammates can find you. Choose Others only if it is not listed.</p>
    </div>
  )
}
