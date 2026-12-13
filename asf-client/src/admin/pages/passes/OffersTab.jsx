import { useEffect, useMemo, useState } from 'react'
import { useAdmin } from '../../AdminContext.jsx'
import useAdminApi from '../../lib/useAdminApi.js'
import useAdminSettings from '../../lib/useAdminSettings.js'
import { CheckField, SelectField, TextAreaField, TextField } from '../../ui/Fields.jsx'
import { useToast } from '../../ui/Toast.jsx'
import DrawPanel from './DrawPanel.jsx'

const MODES = [['off', 'Off (no offer)'], ['first_n', 'First N Full Pass payers'], ['lucky_draw', 'Lucky draw']]

const toForm = (o) => ({ mode: o.mode, firstN: String(o.firstN), visibleToPublic: o.visibleToPublic, publicText: o.publicText })

/* The T-shirt offer switches. Off by default and never public until the admin turns visibility on AND writes the text. */
export default function OffersTab() {
  const admin = useAdmin()
  const api = useAdminApi()
  const toast = useToast()
  const { settings, error, loading, reload } = useAdminSettings()
  const [form, setForm] = useState(null)
  const [initial, setInitial] = useState(null)
  const [busy, setBusy] = useState(false)
  const [saveErr, setSaveErr] = useState('')
  const [tried, setTried] = useState(false)
  const can = admin.isSuper

  useEffect(() => { if (settings) { const f = toForm(settings.offers); setForm(f); setInitial(f); setTried(false) } }, [settings])

  const errors = useMemo(() => {
    const e = {}
    if (!form) return e
    if (form.mode === 'first_n' && (!/^\d{1,6}$/.test(form.firstN.trim()) || Number(form.firstN) < 1 || Number(form.firstN) > 100000)) e.firstN = 'Enter a whole number from 1 to 100000.'
    if (form.publicText.length > 300) e.publicText = 'Keep the text under 300 characters.'
    if (form.visibleToPublic && !form.publicText.trim()) e.publicText = 'Write the text people will see, or switch public visibility off.'
    if (form.visibleToPublic && form.mode === 'off') e.mode = 'Choose an offer mode, or switch public visibility off.'
    return e
  }, [form])

  const dirty = initial && JSON.stringify(form) !== JSON.stringify(initial)
  const show = (k) => (tried ? errors[k] : undefined)
  const set = (patch) => setForm((f) => ({ ...f, ...patch }))

  async function save(ev) {
    ev.preventDefault()
    setTried(true); setSaveErr('')
    if (Object.keys(errors).length) return
    setBusy(true)
    try {
      await api.patch('/api/admin/settings', {
        offers: { mode: form.mode, firstN: Number(form.firstN) || 1000, visibleToPublic: form.visibleToPublic, publicText: form.publicText.trim() },
      })
      toast.success('Offer settings saved.')
      await reload()
    } catch (x) {
      const list = Array.isArray(x.errors) ? x.errors.map((i) => i.message).filter(Boolean).join(' ') : ''
      setSaveErr(list ? `${x.message} ${list}` : x.message)
    } finally { setBusy(false) }
  }

  return (
    <div className="adm-stack">
      {!can && <p className="adm-alert" role="note">You can look at the offer settings but only a super admin can change them.</p>}
      {error && <div className="adm-alert adm-alert--err" role="alert"><span>{error}</span><button type="button" className="btn btn--ghost btn--sm" onClick={reload}>Try again</button></div>}
      {loading && !settings && <p className="muted" role="status">Loading</p>}
      {form && (
        <form className="adm-stack" onSubmit={save} noValidate>
          <section className="adm-card" aria-labelledby="of-h">
            <h2 id="of-h" className="adm-h2">T-shirt offer</h2>
            <p className="muted">An optional extra for Full Pass payers. It is OFF by default and nothing is shown to the public until you turn on public visibility and write the text.</p>
            <SelectField label="Offer" value={form.mode} onChange={(v) => set({ mode: v })} options={MODES} disabled={!can} error={show('mode')} />
            {form.mode === 'first_n' && (
              <TextField label="Number of people (N)" type="number" min={1} max={100000} inputMode="numeric" value={form.firstN} onChange={(v) => set({ firstN: v })} disabled={!can} error={show('firstN')} hint="The first N people whose Full Pass came from a payment." />
            )}
            <CheckField label="Show this offer on the public pages" checked={form.visibleToPublic} onChange={(v) => set({ visibleToPublic: v })} disabled={!can} />
            <TextAreaField label="Text people see" value={form.publicText} onChange={(v) => set({ publicText: v })} maxLength={300} rows={3} disabled={!can} error={show('publicText')} hint="Shown under the pass comparison. Say exactly what the offer is, for example how people qualify." />
          </section>
          {saveErr && <p className="err" role="alert">{saveErr}</p>}
          {can && (
            <div className="adm-savebar">
              <button type="submit" className="btn" disabled={busy || !dirty}>{busy ? 'Saving' : 'Save offer settings'}</button>
              <button type="button" className="btn btn--ghost" disabled={busy || !dirty} onClick={() => { setForm(initial); setTried(false); setSaveErr('') }}>Discard changes</button>
              {!dirty && <span className="muted">No changes</span>}
            </div>
          )}
        </form>
      )}
      {settings && <DrawPanel mode={settings.offers.mode} />}
    </div>
  )
}
