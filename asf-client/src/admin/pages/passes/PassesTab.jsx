import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAdmin } from '../../AdminContext.jsx'
import useAdminApi from '../../lib/useAdminApi.js'
import useAdminSettings from '../../lib/useAdminSettings.js'
import { fmtDhakaDateTime } from '../../lib/dhakaTime.js'
import { CheckField, DateTimeField, SelectField, TextAreaField, TextField } from '../../ui/Fields.jsx'
import { useToast } from '../../ui/Toast.jsx'
import DataTable from '../../ui/DataTable.jsx'
import FilterBar from '../../ui/FilterBar.jsx'
import ConfirmDialog from '../../ui/ConfirmDialog.jsx'
import StatusBadge from '../../ui/StatusBadge.jsx'
import { toPassForm, toPassPatch, validatePassForm } from './passForm.js'

const PAGE = 50
const SOURCE_LABEL = { payment: 'Payment', event: 'Free event', admin: 'Admin grant' }

/* ---- Stats --------------------------------------------------------------------------------- */
function Stat({ label, value, sub }) {
  return (
    <div className="adm-stat">
      <p className="adm-stat__v">{value}</p>
      <p className="adm-stat__l">{label}</p>
      {sub && <p className="adm-stat__s muted">{sub}</p>}
    </div>
  )
}

function Stats({ stats, error, onRetry }) {
  if (error) return <div className="adm-alert adm-alert--err" role="alert"><span>{error}</span><button type="button" className="btn btn--ghost btn--sm" onClick={onRetry}>Try again</button></div>
  if (!stats) return <p className="muted" role="status">Loading numbers</p>
  const cap = stats.capacity ? `${stats.capacityUsed} of ${stats.capacity}` : `${stats.capacityUsed} (no limit)`
  return (
    <section aria-labelledby="ps-h">
      <h2 id="ps-h" className="adm-h2">Numbers</h2>
      <div className="adm-stats">
        <Stat label="Full Pass" value={stats.full} sub={`Paid ${stats.fullBySource.payment} · Free event ${stats.fullBySource.event} · Admin ${stats.fullBySource.admin}`} />
        <Stat label="Limited Pass" value={stats.limited} />
        <Stat label="All participants" value={stats.participants} />
        <Stat label="Paid passes against capacity" value={cap} />
      </div>
      <p className="adm-stats__flags">
        Sales right now: <StatusBadge status={stats.salesOpen ? 'open' : 'closed'} label={stats.salesOpen ? 'Open' : 'Closed'} />{' '}
        {stats.soldOut && <StatusBadge status="rejected" label="Sold out" />}
      </p>
      <p className="muted adm-note">Sales are open only when the Full Pass is enabled with a fee, "Sales open" is on, the time is inside the window, the Participant portal is open and the capacity is not used up.</p>
    </section>
  )
}

/* ---- Holders ------------------------------------------------------------------------------- */
function Holders({ canEdit, onChanged }) {
  const api = useAdminApi()
  const toast = useToast()
  const [filters, setFilters] = useState({ type: '', source: '', q: '' })
  const [page, setPage] = useState(1)
  const [state, setState] = useState({ items: [], total: 0, loading: true, error: '' })
  const [dialog, setDialog] = useState(null) // { kind: 'grant' | 'revoke', email? }
  const [email, setEmail] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [dialogErr, setDialogErr] = useState('')

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: '' }))
    try {
      const { data } = await api.get('/api/admin/passes', { ...filters, page, limit: PAGE })
      setState({ items: data.items, total: data.total, loading: false, error: '' })
    } catch (e) { setState({ items: [], total: 0, loading: false, error: e.message }) }
  }, [api, filters, page])
  useEffect(() => { load() }, [load])

  const change = (k, v) => { setFilters((f) => ({ ...f, [k]: v })); setPage(1) }
  const dirty = Boolean(filters.type || filters.source || filters.q)
  const open = (kind, mail = '') => { setDialog({ kind, email: mail }); setEmail(mail); setReason(''); setDialogErr('') }
  const close = () => { if (!busy) setDialog(null) }

  const validEmail = /^\S+@\S+\.\S+$/.test(email.trim())
  const ready = validEmail && reason.trim().length >= 3

  async function run() {
    setBusy(true); setDialogErr('')
    try {
      const res = await api.post(`/api/admin/passes/${dialog.kind}`, { email: email.trim().toLowerCase(), reason: reason.trim() })
      toast.success(res.message || (dialog.kind === 'grant' ? 'Full Pass granted.' : 'Admin grant removed.'))
      setDialog(null)
      await load()
      onChanged?.()
    } catch (e) {
      const known = { PASS_ALREADY_GRANTED: 'This person already has an admin grant.', PASS_NO_ADMIN_GRANT: 'This person has no admin grant to remove.', PARTICIPANT_NOT_FOUND: 'No participant has this email. They must sign up and create a profile first.' }
      setDialogErr(known[e.code] || e.message)
    } finally { setBusy(false) }
  }

  const columns = [
    { key: 'name', header: 'Participant', render: (u) => <>{u.name}<br /><span className="muted">{u.email}</span>{u.phone ? <><br /><span className="muted">{u.phone}</span></> : null}</> },
    { key: 'code', header: 'Code', render: (u) => u.participantCode || '' },
    { key: 'inst', header: 'Institution', render: (u) => <>{u.institution}<br /><span className="muted">{u.studentClass}</span></> },
    { key: 'pass', header: 'Pass', render: (u) => <StatusBadge status={u.type === 'full' ? 'confirmed' : 'pending'} label={u.type === 'full' ? 'Full' : 'Limited'} /> },
    { key: 'rank', header: 'Rank', render: (u) => (u.rank ?? '') },
    { key: 'tshirt', header: 'T-shirt', render: (u) => (u.tshirt ? 'Qualifies' : '') },
    { key: 'source', header: 'Source', render: (u) => (u.type === 'full' ? (SOURCE_LABEL[u.source] || '') : '') },
    {
      key: 'grant', header: 'Admin grant',
      render: (u) => (u.adminGrant ? <>{u.adminGrant.reason}<br /><span className="muted">{u.adminGrant.by}, {fmtDhakaDateTime(u.adminGrant.at)}</span></> : ''),
    },
    ...(canEdit ? [{
      key: 'act', header: 'Action',
      render: (u) => (u.adminGrant
        ? <button type="button" className="btn btn--ghost btn--sm" onClick={() => open('revoke', u.email)}>Revoke grant</button>
        : <button type="button" className="btn btn--ghost btn--sm" disabled={u.type === 'full'} title={u.type === 'full' ? 'Already Full' : undefined} onClick={() => open('grant', u.email)}>Grant Full</button>),
    }] : []),
  ]

  return (
    <section aria-labelledby="ph-h">
      <h2 id="ph-h" className="adm-h2">Pass holders</h2>
      <FilterBar search={filters.q} onSearch={(v) => change('q', v)} searchLabel="Search name, email, code, phone" dirty={dirty} onReset={() => { setFilters({ type: '', source: '', q: '' }); setPage(1) }}>
        <SelectField label="Pass" value={filters.type} onChange={(v) => change('type', v)} options={[['', 'All'], ['full', 'Full'], ['limited', 'Limited']]} />
        <SelectField label="Source" value={filters.source} onChange={(v) => change('source', v)} options={[['', 'All'], ['payment', 'Payment'], ['event', 'Free event'], ['admin', 'Admin grant']]} />
      </FilterBar>
      {canEdit && <div className="adm-actions"><button type="button" className="btn btn--sm" onClick={() => open('grant')}>Grant a Full Pass</button></div>}
      <DataTable caption="Pass holders" columns={columns} rows={state.items} rowKey={(u) => u.email} loading={state.loading} error={state.error} onRetry={load}
        empty="No participants match." page={page} pageSize={PAGE} total={state.total} onPageChange={setPage} />

      <ConfirmDialog open={Boolean(dialog)} busy={busy} error={dialogErr} confirmDisabled={!ready}
        title={dialog?.kind === 'revoke' ? 'Remove the admin grant' : 'Grant a Full Pass'}
        confirmLabel={dialog?.kind === 'revoke' ? 'Remove grant' : 'Grant Full Pass'} tone={dialog?.kind === 'revoke' ? 'danger' : 'default'}
        onConfirm={run} onCancel={close}>
        <TextField label="Participant email" type="email" value={email} onChange={setEmail} disabled={Boolean(dialog?.email)} autoComplete="off" />
        <TextAreaField label="Reason (written to the audit log)" value={reason} onChange={setReason} rows={3} maxLength={300} hint="At least 3 characters." />
        {dialog?.kind === 'revoke' && <p className="muted adm-note">This removes only the admin grant. The person stays Full if they paid or are in a free-pass event.</p>}
      </ConfirmDialog>
    </section>
  )
}

/* ---- Pass settings ------------------------------------------------------------------------- */
export default function PassesTab() {
  const admin = useAdmin()
  const api = useAdminApi()
  const toast = useToast()
  const { settings, error, loading, reload } = useAdminSettings()
  const [stats, setStats] = useState(null)
  const [statsErr, setStatsErr] = useState('')
  const [form, setForm] = useState(null)
  const [initial, setInitial] = useState(null)
  const [busy, setBusy] = useState(false)
  const [saveErr, setSaveErr] = useState('')
  const [tried, setTried] = useState(false)
  const can = admin.isSuper

  const loadStats = useCallback(async () => {
    try { setStats((await api.get('/api/admin/passes/stats')).data); setStatsErr('') } catch (e) { setStatsErr(e.message) }
  }, [api])
  useEffect(() => { loadStats() }, [loadStats])

  useEffect(() => { if (settings) { const f = toPassForm(settings.passes); setForm(f); setInitial(f); setTried(false) } }, [settings])

  const errors = useMemo(() => (form ? validatePassForm(form) : {}), [form])
  const dirty = initial && JSON.stringify(form) !== JSON.stringify(initial)
  const show = (k) => (tried ? errors[k] : undefined)
  const setFull = (patch) => setForm((f) => ({ ...f, full: { ...f.full, ...patch } }))
  const setLimited = (patch) => setForm((f) => ({ ...f, limited: { ...f.limited, ...patch } }))

  async function save(ev) {
    ev.preventDefault()
    setTried(true); setSaveErr('')
    if (Object.keys(errors).length) return
    if (form.full.enabled && !initial.full.enabled && !window.confirm(`The Full Pass will be shown on the public pages at ${form.full.fee} BDT. Turn it on?`)) return
    setBusy(true)
    try {
      await api.patch('/api/admin/settings', toPassPatch(form))
      toast.success('Pass settings saved.')
      await reload()
      loadStats()
    } catch (x) {
      const list = Array.isArray(x.errors) ? x.errors.map((i) => i.message).filter(Boolean).join(' ') : ''
      const known = { PASS_FEE_REQUIRED: 'Set a fee above 0 before enabling the Full Pass.', INVALID_DATE: 'Sales must close after they open.' }
      setSaveErr(known[x.code] || (list ? `${x.message} ${list}` : x.message))
    } finally { setBusy(false) }
  }

  return (
    <div className="adm-stack">
      <Stats stats={stats} error={statsErr} onRetry={loadStats} />

      {!can && <p className="adm-alert" role="note">You can look at the pass settings but only a super admin can change them.</p>}
      {error && <div className="adm-alert adm-alert--err" role="alert"><span>{error}</span><button type="button" className="btn btn--ghost btn--sm" onClick={reload}>Try again</button></div>}
      {loading && !settings && <p className="muted" role="status">Loading</p>}

      {form && (
        <form className="adm-stack" onSubmit={save} noValidate>
          {tried && Object.keys(errors).length > 0 && <p className="err" role="alert">Please fix the {Object.keys(errors).length} highlighted field(s).</p>}

          <section className="adm-card" aria-labelledby="pf-h">
            <h2 id="pf-h" className="adm-h2">Full Pass (paid)</h2>
            <p className="muted">Nothing is public until you tick "Enabled". The lines below are exactly what people read, so write only what the club will really provide.</p>
            <CheckField label="Enabled (show the Full Pass on the public pages)" checked={form.full.enabled} onChange={(v) => setFull({ enabled: v })} disabled={!can} />
            <div className="adm-grid2">
              <TextField label="Name" value={form.full.title} onChange={(v) => setFull({ title: v })} maxLength={40} disabled={!can} error={show('fullTitle')} />
              <TextField label="Fee (BDT)" type="number" min={0} inputMode="numeric" value={form.full.fee} onChange={(v) => setFull({ fee: v })} disabled={!can} error={show('fee')} hint="Whole taka." />
            </div>
            <TextAreaField label="What the pass includes (one line each)" value={form.full.lines} onChange={(v) => setFull({ lines: v })} rows={5} disabled={!can} error={show('fullLines')} hint="Up to 12 lines, 120 characters each. For example: Lunch on Friday." />
            <TextAreaField label="Note under the lines (optional)" value={form.full.note} onChange={(v) => setFull({ note: v })} rows={2} maxLength={300} disabled={!can} error={show('fullNote')} />
            <CheckField label="Sales open" checked={form.full.salesOpen} onChange={(v) => setFull({ salesOpen: v })} disabled={!can} hint="Master switch for buying. Payment itself is built in the next step, so nobody can pay yet." />
            <div className="adm-grid2">
              <DateTimeField label="Sales open at (optional)" value={form.full.opensAt} onChange={(v) => setFull({ opensAt: v })} disabled={!can} />
              <DateTimeField label="Sales close at (optional)" value={form.full.closesAt} onChange={(v) => setFull({ closesAt: v })} disabled={!can} error={show('closesAt')} />
            </div>
            <TextField label="Capacity (optional)" type="number" min={1} inputMode="numeric" value={form.full.capacity} onChange={(v) => setFull({ capacity: v })} disabled={!can} error={show('capacity')} hint="Empty = no limit. Counts paid passes only; free-event and admin passes do not use it." />
          </section>

          <section className="adm-card" aria-labelledby="pl-h">
            <h2 id="pl-h" className="adm-h2">Limited Pass (free)</h2>
            <p className="muted">Everyone starts here. It cannot be switched off, and a Limited person is never stopped from registering. Only the text is editable.</p>
            <TextField label="Name" value={form.limited.title} onChange={(v) => setLimited({ title: v })} maxLength={40} disabled={!can} error={show('limitedTitle')} />
            <TextAreaField label="What it includes (one line each)" value={form.limited.lines} onChange={(v) => setLimited({ lines: v })} rows={3} disabled={!can} error={show('limitedLines')} />
            <TextAreaField label="Note (optional)" value={form.limited.note} onChange={(v) => setLimited({ note: v })} rows={2} maxLength={300} disabled={!can} error={show('limitedNote')} />
          </section>

          {saveErr && <p className="err" role="alert">{saveErr}</p>}
          {can && (
            <div className="adm-savebar">
              <button type="submit" className="btn" disabled={busy || !dirty}>{busy ? 'Saving' : 'Save pass settings'}</button>
              <button type="button" className="btn btn--ghost" disabled={busy || !dirty} onClick={() => { setForm(initial); setTried(false); setSaveErr('') }}>Discard changes</button>
              {!dirty && <span className="muted">No changes</span>}
            </div>
          )}
        </form>
      )}

      <Holders canEdit={admin.canEdit} onChanged={loadStats} />
    </div>
  )
}
