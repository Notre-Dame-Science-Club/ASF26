import { useEffect, useState } from 'react'
import { useAdmin } from '../../AdminContext.jsx'
import useAdminApi from '../../lib/useAdminApi.js'
import useAdminSettings from '../../lib/useAdminSettings.js'
import { SelectField, TextAreaField, TextField } from '../../ui/Fields.jsx'
import { useToast } from '../../ui/Toast.jsx'

/* Step 14B-b: payment mode and the manual bKash group (plan v5 U4). The gateway choices come with Step 14D. */
export default function PaymentSystemTab() {
  const can = useAdmin().isSuper
  const api = useAdminApi()
  const toast = useToast()
  const { settings, error, reload } = useAdminSettings()
  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => {
    if (!settings) return
    const p = settings.payments || {}
    setF({ number: '', label: 'Personal', holderName: '', instructions: '', maxAgeDays: 3, maxAttempts: 3, ...p.manual, activeMode: p.activeMode || 'off' })
  }, [settings])

  if (!f) return <p className="muted" role="status">{error || 'Loading'}</p>
  const bind = (k) => ({ value: String(f[k]), onChange: (v) => setF({ ...f, [k]: v }), disabled: !can })

  async function save(e) {
    e.preventDefault()
    setBusy(true); setErr('')
    const { activeMode, number, ...manual } = f
    try {
      await api.patch('/api/admin/settings', {
        payments: { activeMode, manual: { ...manual, ...(number ? { number } : {}), maxAgeDays: Number(manual.maxAgeDays), maxAttempts: Number(manual.maxAttempts) } },
      })
      toast.success('Payment system saved.')
      await reload()
    } catch (x) { setErr(x.errors?.map((i) => i.message).join(' ') || x.message) } finally { setBusy(false) }
  }

  return (
    <form className="adm-stack" onSubmit={save} noValidate>
      {!can && <p className="adm-alert" role="note">Only a super admin can change the payment system.</p>}
      <section className="adm-card">
        <h2 className="adm-h2">Manual bKash (Send Money)</h2>
        <SelectField label="Payment mode" options={[['off', 'Off (nobody can pay)'], ['manual', 'Manual bKash']]} {...bind('activeMode')} />
        <TextField label="Receiving bKash number" inputMode="numeric" {...bind('number')} />
        <SelectField label="Account type" options={[['Personal', 'Personal'], ['Agent', 'Agent'], ['Merchant', 'Merchant']]} {...bind('label')} />
        <TextField label="Account holder name" {...bind('holderName')} />
        <TextAreaField label="Instructions for participants" rows={3} maxLength={1000} {...bind('instructions')} />
        <TextField label="Oldest payment accepted (days)" type="number" min={1} max={30} {...bind('maxAgeDays')} />
        <TextField label="Attempts per order" type="number" min={1} max={10} {...bind('maxAttempts')} />
      </section>
      {err && <p className="err" role="alert">{err}</p>}
      {can && <div className="adm-savebar"><button type="submit" className="btn" disabled={busy}>{busy ? 'Saving' : 'Save payment system'}</button></div>}
    </form>
  )
}
