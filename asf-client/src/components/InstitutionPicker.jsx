import { useEffect, useState } from 'react'
import { searchInstitutions, createInstitution } from '../lib/api.js'

export default function InstitutionPicker({ value, onChange }) {
  const [text, setText] = useState('')
  const [results, setResults] = useState([])
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const q = text.trim()

  useEffect(() => {
    if (q.length < 2) { setResults([]); return }
    let live = true
    const timer = setTimeout(() => {
      searchInstitutions(q).then((r) => { if (live) { setResults(r.data); setErr('') } }).catch((e) => { if (live) setErr(e.message) })
    }, 300)
    return () => { live = false; clearTimeout(timer) }
  }, [q])

  const pick = (inst) => { onChange(inst); setText(''); setResults([]) }
  const add = async () => {
    setBusy(true); setErr('')
    try { pick((await createInstitution(q)).data) } catch (e) { setErr(e.message) }
    setBusy(false)
  }
  const exact = results.some((r) => r.name.toLowerCase() === q.toLowerCase())

  return (
    <div className="form">
      {value ? (
        <>
          <p><span className="muted">Institution: </span><b>{value.name}</b></p>
          <div><button type="button" className="btn btn--ghost btn--sm" onClick={() => onChange(null)}>Change</button></div>
        </>
      ) : (
        <>
          <label>Institution<input value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" /></label>
          {results.length > 0 && <div className="chips">{results.map((r) => <button key={r._id} type="button" className="btn btn--ghost btn--sm" onClick={() => pick(r)}>{r.name}</button>)}</div>}
          {q.length >= 3 && !exact && <div><button type="button" className="btn btn--ghost btn--sm" disabled={busy} onClick={add}>Add "{q}" as my institution</button></div>}
        </>
      )}
      {err && <p className="err" role="alert">{err}</p>}
      <p className="muted">Pick your institution from the list so your teammates can find you. Add it only if it is not listed.</p>
    </div>
  )
}
