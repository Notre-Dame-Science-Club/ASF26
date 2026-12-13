import { useEffect, useState } from 'react'
import { useAdmin } from '../../AdminContext.jsx'
import useAdminApi from '../../lib/useAdminApi.js'
import useAdminSettings from '../../lib/useAdminSettings.js'
import { SelectField, TextAreaField, TextField } from '../../ui/Fields.jsx'
import { useToast } from '../../ui/Toast.jsx'

/* Step 14B-b: payment mode and the manual bKash group (plan v5 U4). Step 14D-c: gateway modes, read-only status line, Test connection. */
export default function PaymentSystemTab() {
  const can = useAdmin().isSuper
  const api = useAdminApi()
  const toast = useToast()
  const { settings, error, reload } = useAdminSettings()
  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [gw, setGw] = useState(null)
  const [testing, setTesting] = useState(false)
  const [testMsg, setTestMsg] = useState('')

  const loadGw = async () => { try { setGw((await api.get('/api/admin/payments/gateway-status')).data) } catch { setGw(null) } }
  useEffect(() => { loadGw() }, []) // eslint-disable-line react-hooks/exhaustive-deps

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
        payments: { activeMode, gateway: { enabled: activeMode === 'gateway' || activeMode === 'both' }, manual: { ...manual, ...(number ? { number } : {}), maxAgeDays: Number(manual.maxAgeDays), maxAttempts: Number(manual.maxAttempts) } },
      })
      toast.success('Payment system saved.')
      await reload(); await loadGw()
    } catch (x) { setErr(x.errors?.map((i) => i.message).join(' ') || x.message) } finally { setBusy(false) }
  }

  return (
    <form className="adm-stack" onSubmit={save} noValidate>
      {!can && <p className="adm-alert" role="note">Only a super admin can change the payment system.</p>}
      <section className="adm-card">
        <h2 className="adm-h2">Payment system</h2>
        <p className="muted">Switching affects new payments only. An order keeps the method it was created with.</p>
        <SelectField label="Payment mode" options={[['off', 'Off (nobody can pay)'], ['manual', 'Manual bKash only'], ['gateway', 'bKash gateway only'], ['both', 'Both (participant chooses)']]} {...bind('activeMode')} />
      </section>
      <section className="adm-card">
        <h2 className="adm-h2">bKash gateway (status)</h2>
        {gw ? (
          <dl className="review">
            <div><dt>Environment</dt><dd>{gw.env || 'not set'}</dd></div>
            <div><dt>Credentials in Vercel</dt><dd>{gw.credentialsPresent ? 'Yes' : 'No'}</dd></div>
            <div><dt>Ready to use</dt><dd>{gw.usable ? 'Yes' : `No. ${gw.problem}`}</dd></div>
            <div><dt>Last connection test</dt><dd>{gw.lastTest ? `${gw.lastTest.ok ? 'OK' : 'Failed'}, ${new Date(gw.lastTest.at).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' })}` : 'Never'}</dd></div>
          </dl>
        ) : <p className="muted">Status not available.</p>}
        <p className="muted">The four bKash values are set only in the Vercel environment of the backend. They are never shown or stored here.</p>
        {can && <button type="button" className="btn btn--ghost" disabled={testing || !gw?.usable} onClick={async () => {
          setTesting(true); setTestMsg('')
          try { const r = (await api.post('/api/admin/payments/test-gateway')).data; setTestMsg(`${r.ok ? 'OK: ' : 'Failed: '}${r.message}`); await loadGw() }
          catch (x) { setTestMsg(x.message) } finally { setTesting(false) }
        }}>{testing ? 'Testing' : 'Test connection'}</button>}
        {testMsg && <p role="status">{testMsg}</p>}
      </section>
      <section className="adm-card">
        <h2 className="adm-h2">Manual bKash (Send Money)</h2>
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
