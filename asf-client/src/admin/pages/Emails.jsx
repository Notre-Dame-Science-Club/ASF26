import Compose from './Compose.jsx'
import { useCallback, useEffect, useState } from 'react'
import useAdminApi from '../lib/useAdminApi.js'
import { useAdminTitle } from '../layout/useAdminPageChrome.js'
import { fmtDhakaDateTime } from '../lib/dhakaTime.js'
import DataTable from '../ui/DataTable.jsx'
import Drawer from '../ui/Drawer.jsx'

const BASE = '/api/admin/email-templates'

function Log({ api }) {
  const [q, setQ] = useState({ page: 1, status: '', templateKey: '', recipient: '' })
  const [data, setData] = useState({ items: [], total: 0 })
  const [state, setState] = useState({ loading: true, error: '', note: '' })
  const [open, setOpen] = useState(null)

  const load = useCallback(async () => {
    try {
      const query = Object.fromEntries(Object.entries(q).filter(([, v]) => v))
      setData((await api.get('/api/admin/emails', query)).data)
      setState((s) => ({ ...s, loading: false, error: '' }))
    } catch (e) { setState({ loading: false, error: e.message, note: '' }) }
  }, [api, q])
  useEffect(() => { load() }, [load])

  async function retry(path) {
    try {
      const { data: d } = await api.post(path, {})
      setState((s) => ({ ...s, note: `${d.count} email(s) queued again.` }))
      setOpen(null); load()
    } catch (e) { setState((s) => ({ ...s, error: e.message })) }
  }
  const filter = (key) => (e) => setQ({ ...q, page: 1, [key]: e.target.value })

  return (
    <>
      <div className="adm-field">
        <label>Status <select value={q.status} onChange={filter('status')}><option value="">All</option><option>pending</option><option>sent</option><option>failed</option></select></label>
        <label>Template key <input value={q.templateKey} onChange={filter('templateKey')} /></label>
        <label>Recipient <input value={q.recipient} onChange={filter('recipient')} /></label>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => retry('/api/admin/emails/retry-failed')}>Retry failed</button>
      </div>
      <p role="status" className="muted">{state.note}</p>
      <DataTable caption="Email log" rows={data.items} loading={state.loading} error={state.error} onRetry={load} empty="No emails yet."
        page={q.page} pageSize={25} total={data.total} onPageChange={(page) => setQ({ ...q, page })}
        columns={[
          { key: 'createdAt', header: 'When (Dhaka time)', render: (r) => fmtDhakaDateTime(r.createdAt) },
          { key: 'recipientEmail', header: 'To' },
          { key: 'templateKey', header: 'Template' },
          { key: 'emailStatus', header: 'Status' },
          { key: 'view', header: '', render: (r) => <button type="button" className="btn btn--ghost btn--sm" onClick={() => setOpen(r)}>View</button> },
        ]} />
      <Drawer open={Boolean(open)} onClose={() => setOpen(null)} title="Email">
        {open && <>
          <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{JSON.stringify(open, null, 2)}</pre>
          {open.emailStatus === 'failed' && <button type="button" className="btn" onClick={() => retry(`/api/admin/emails/${open._id}/retry`)}>Retry</button>}
        </>}
      </Drawer>
    </>
  )
}

function Templates({ api }) {
  const [items, setItems] = useState([])
  const [form, setForm] = useState(null)
  const [dirty, setDirty] = useState(false)
  const [preview, setPreview] = useState(null)
  const [note, setNote] = useState('')

  const load = useCallback(() => api.get(BASE).then((r) => setItems(r.data.items)).catch((e) => setNote(e.message)), [api])
  useEffect(() => { load() }, [load])

  const edit = (patch) => { setForm({ ...form, ...patch }); setDirty(true) }
  const run = (fn) => async () => { setNote(''); try { await fn() } catch (e) { setNote(e.message) } }
  const body = () => ({ subject: form.subject, bodyText: form.bodyText })

  return (
    <div className="form">
      <label>Template
        <select value={form?.key || ''} onChange={(e) => { setForm(items.find((t) => t.key === e.target.value) || null); setDirty(false); setPreview(null); setNote('') }}>
          <option value="">Choose one</option>
          {items.map((t) => <option key={t.key} value={t.key}>{t.key}</option>)}
        </select>
      </label>
      {form && <>
        <label>Subject <input value={form.subject} maxLength={200} onChange={(e) => edit({ subject: e.target.value })} /></label>
        <label>Body <textarea rows={12} value={form.bodyText} maxLength={5000} onChange={(e) => edit({ bodyText: e.target.value })} /></label>
        <p>Add to body: {form.variables.map((v) => <button type="button" key={v} className="btn btn--ghost btn--sm" onClick={() => edit({ bodyText: `${form.bodyText}{{${v}}}` })}>{v}</button>)}</p>
        <label><input type="checkbox" checked={form.enabled} onChange={(e) => edit({ enabled: e.target.checked })} /> Enabled</label>
        <p>
          <button type="button" className="btn" onClick={run(async () => { await api.patch(`${BASE}/${form.key}`, { ...body(), enabled: form.enabled }); setDirty(false); setNote('Saved.'); load() })}>Save</button>{' '}
          <button type="button" className="btn btn--ghost" onClick={run(async () => setPreview((await api.post(`${BASE}/${form.key}/preview`, body())).data))}>Preview</button>{' '}
          <button type="button" className="btn btn--ghost" disabled={dirty} onClick={run(async () => { await api.post(`${BASE}/${form.key}/test`, {}); setNote('Test queued. Check your inbox, spam folder and the log.') })}>Send test to me</button>
        </p>
        {dirty && <p className="muted">Save before sending a test.</p>}
      </>}
      <p role="status">{note}</p>
      {preview && <><p><strong>{preview.subject}</strong></p><iframe title="Email preview" sandbox="" srcDoc={preview.html} style={{ width: '100%', height: 420, background: '#fff' }} /></>}
    </div>
  )
}

export default function Emails() {
  useAdminTitle('Communication')
  const api = useAdminApi()
  const [tab, setTab] = useState('log')
  return (
    <>
      <header className="adm-head"><h1 className="adm-h1">Communication</h1></header>
      <p>
        {[['log', 'Email log'], ['templates', 'Templates'], ['compose', 'Compose']].map(([k, label]) => (
          <button type="button" key={k} aria-pressed={tab === k} className={tab === k ? 'btn btn--sm' : 'btn btn--ghost btn--sm'} onClick={() => setTab(k)}>{label}</button>
        ))}
      </p>
      {tab === 'log' && <Log api={api} />}
      {tab === 'templates' && <Templates api={api} />}
      {tab === 'compose' && <Compose api={api} />}
    </>
  )
}
