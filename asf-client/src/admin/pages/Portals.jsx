import { useState } from 'react'
import { useAdmin } from '../AdminContext.jsx'
import useAdminApi from '../lib/useAdminApi.js'
import useAdminSettings from '../lib/useAdminSettings.js'
import { useAdminTitle } from '../layout/useAdminPageChrome.js'
import useNow from '../../lib/useNow.js'
import { PORTALS, previewPortalState, publicLine } from '../lib/portalState.js'
import { fmtDhakaDateTime } from '../lib/dhakaTime.js'
import StatusBadge from '../ui/StatusBadge.jsx'
import { useToast } from '../ui/Toast.jsx'
import ConfirmDialog from '../ui/ConfirmDialog.jsx'
import PortalActionDialog from './PortalActionDialog.jsx'

const DONE = {
  open: 'is now open', close: 'is now closed', extend: 'closing time updated', schedule: 'opening scheduled', reset: 'is back to Soon',
}

function serverMessage(e) {
  const list = Array.isArray(e.errors) ? e.errors.map((x) => x.message).filter(Boolean) : []
  return list.length ? `${e.message} ${list.join(' ')}` : e.message
}

export default function Portals() {
  useAdminTitle('Portals')
  const admin = useAdmin()
  const api = useAdminApi()
  const toast = useToast()
  const now = useNow(30000)
  const { settings, publicStates, error, loading, reload } = useAdminSettings()
  const [dialog, setDialog] = useState(null) // { key, action }
  const [busy, setBusy] = useState(false)
  const [dlgErr, setDlgErr] = useState('')

  const meta = dialog && PORTALS.find((p) => p.key === dialog.key)

  async function run(body) {
    setBusy(true); setDlgErr('')
    try {
      await api.patch(`/api/admin/portals/${dialog.key}`, body)
      toast.success(`${meta.name} ${DONE[dialog.action]}.`)
      setDialog(null)
      await reload()
    } catch (e) { setDlgErr(serverMessage(e)) } finally { setBusy(false) }
  }

  return (
    <>
      <header className="adm-head">
        <h1 className="adm-h1">Portals</h1>
        <p className="muted">Each portal is a separate switch. The website and the server both follow it, usually within a minute.</p>
      </header>

      {!admin.isSuper && <p className="adm-alert" role="note">You can look at the portals but only a super admin can change them.</p>}
      {error && <div className="adm-alert adm-alert--err" role="alert"><span>{error}</span><button type="button" className="btn btn--ghost btn--sm" onClick={reload}>Try again</button></div>}
      {loading && !settings && <p className="muted" role="status">Loading</p>}

      {settings && (
        <div className="adm-pgrid">
          {PORTALS.map((m) => {
            const p = settings.portals[m.key]
            const state = previewPortalState(p, now)
            const pub = publicStates?.[m.key]
            const can = admin.isSuper
            return (
              <section key={m.key} className="adm-pcard" aria-labelledby={`p-${m.key}`}>
                <header className="adm-pcard__head">
                  <h2 id={`p-${m.key}`} className="adm-h2">{m.full}</h2>
                  <StatusBadge status={state} />
                </header>
                <p className="adm-pcard__line">{publicLine(m.key, state, p)}</p>
                <dl className="adm-dl">
                  <div><dt>Opens</dt><dd>{p.opensAt ? fmtDhakaDateTime(p.opensAt) : 'Not scheduled'}</dd></div>
                  <div><dt>Closes</dt><dd>{p.closesAt ? fmtDhakaDateTime(p.closesAt) : 'No end date'}</dd></div>
                  <div><dt>Message</dt><dd>{p.message || 'None'}</dd></div>
                  <div><dt>Last change</dt><dd>{p.updatedAt ? `${p.updatedBy || 'Unknown'}, ${fmtDhakaDateTime(p.updatedAt)}` : 'Never changed'}</dd></div>
                  <div><dt>Public API says</dt><dd>{pub ? <>{pub === 'coming_soon' ? 'Soon' : pub === 'open' ? 'Open' : 'Closed'}{pub === state ? ' (matches)' : ' (differs: wait a minute for the cache, then refresh)'}</> : 'Not available'}</dd></div>
                </dl>
                <div className="adm-pcard__actions">
                  <button type="button" className="btn btn--sm" disabled={!can || state === 'open'} onClick={() => { setDlgErr(''); setDialog({ key: m.key, action: 'open' }) }}>Open now</button>
                  <button type="button" className="btn btn--ghost btn--sm" disabled={!can || state === 'closed'} onClick={() => { setDlgErr(''); setDialog({ key: m.key, action: 'close' }) }}>Close now</button>
                  <button type="button" className="btn btn--ghost btn--sm" disabled={!can || state === 'coming_soon'} onClick={() => { setDlgErr(''); setDialog({ key: m.key, action: 'extend' }) }}>Extend</button>
                  <button type="button" className="btn btn--ghost btn--sm" disabled={!can || p.status !== 'coming_soon' || state === 'open'} onClick={() => { setDlgErr(''); setDialog({ key: m.key, action: 'schedule' }) }}>Schedule</button>
                  <button type="button" className="btn btn--ghost btn--sm" disabled={!can || (p.status === 'coming_soon' && !p.opensAt && !p.closesAt)} onClick={() => { setDlgErr(''); setDialog({ key: m.key, action: 'reset' }) }}>Reset to Soon</button>
                </div>
                <p className="adm-pcard__hint muted">Extend works while open or closed. Schedule works while the portal is on Soon.</p>
              </section>
            )
          })}
        </div>
      )}

      {dialog && dialog.action !== 'reset' && (
        <PortalActionDialog key={`${dialog.key}-${dialog.action}`} portal={settings.portals[dialog.key]} meta={meta} action={dialog.action}
          busy={busy} error={dlgErr} onCancel={() => setDialog(null)} onSubmit={run} />
      )}
      {dialog && dialog.action === 'reset' && (
        <ConfirmDialog open title={`Reset to Soon: ${meta.name}`} tone="danger" confirmLabel="Reset to Soon" busy={busy} error={dlgErr}
          onConfirm={() => run({ action: 'reset', confirm: true })} onCancel={() => setDialog(null)}>
          <p>The portal goes back to "will start soon" and all opening and closing times are cleared. If it is open now, new {meta.noun === 'Registration' ? 'sign-ups and event registrations' : 'applications'} stop straight away.</p>
          <p className="muted">People who already took part keep their accounts and records.</p>
        </ConfirmDialog>
      )}
    </>
  )
}
