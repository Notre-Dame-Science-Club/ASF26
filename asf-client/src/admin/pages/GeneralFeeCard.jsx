import { useEffect, useState } from 'react'
import useAdminApi from '../lib/useAdminApi.js'
import { publicRequest } from '../../lib/api.js'

export default function GeneralFeeCard({ value, canSave, onSaved }) {
  const api = useAdminApi()
  const [enabled, setEnabled] = useState(Boolean(value?.enabled))
  const [amount, setAmount] = useState(value?.amount ?? 100)
  const [exempt, setExempt] = useState(value?.exemptSegmentIds || [])
  const [includes, setIncludes] = useState((value?.includes || []).join('\n'))
  const [segments, setSegments] = useState([])
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { publicRequest('/api/segments').then((r) => setSegments(r.data || [])).catch(() => setMsg('Could not load segments.')) }, [])

  const save = async (e) => {
    e.preventDefault()
    if (enabled && !value?.enabled && !window.confirm(`New registrations will be charged ${amount} BDT unless exempt. Turn the general fee on?`)) return
    setBusy(true); setMsg('')
    try {
      await api.patch('/api/admin/settings', { generalFee: { enabled, amount: Number(amount), exemptSegmentIds: exempt, includes: includes.split('\n').map((x) => x.trim()).filter(Boolean) } })
      setMsg('Saved'); await onSaved()
    } catch (x) { setMsg(x.message) } finally { setBusy(false) }
  }

  return (
    <form className="form panel" onSubmit={save}>
      <h2 className="h3">General festival fee</h2>
      <p className="muted">Applies to new registrations only, for events with no fee of their own.</p>
      <label><input type="checkbox" checked={enabled} disabled={!canSave} onChange={(e) => setEnabled(e.target.checked)} /> Charge the general fee</label>
      <label>Amount (BDT)<input type="number" min="1" required value={amount} disabled={!canSave} onChange={(e) => setAmount(e.target.value)} /></label>
      <fieldset disabled={!canSave}>
        <legend>Exempt segments</legend>
        {segments.map((s) => (
          <label key={s._id}><input type="checkbox" checked={exempt.includes(s._id)} onChange={(e) => setExempt(e.target.checked ? [...exempt, s._id] : exempt.filter((x) => x !== s._id))} /> {s.name}</label>
        ))}
      </fieldset>
      <label>What the fee includes (one per line)<textarea rows={3} value={includes} disabled={!canSave} onChange={(e) => setIncludes(e.target.value)} /></label>
      {msg && <p role="status">{msg}</p>}
      {canSave && <button className="btn" disabled={busy}>Save fee settings</button>}
    </form>
  )
}
