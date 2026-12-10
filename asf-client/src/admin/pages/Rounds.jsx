import { useCallback, useEffect, useState } from 'react'
import useAdminApi from '../lib/useAdminApi.js'
import { useAdmin } from '../AdminContext.jsx'
import { useAdminTitle } from '../layout/useAdminPageChrome.js'
import { useToast } from '../ui/Toast.jsx'
import DataTable from '../ui/DataTable.jsx'
import ConfirmDialog from '../ui/ConfirmDialog.jsx'

const LABEL = { selected: 'Selected', not_selected: 'Not selected' }

export default function Rounds() {
  useAdminTitle('Round selection')
  const api = useAdminApi()
  const toast = useToast()
  const { canEdit } = useAdmin()
  const [events, setEvents] = useState([])
  const [event, setEvent] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState({ items: [], total: 0 })
  const [selected, setSelected] = useState(new Set())
  const [result, setResult] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { api.get('/api/admin/rounds/events').then((r) => setEvents(r.data)).catch((e) => toast.error(e.message)) }, [api, toast])
  const load = useCallback(() => {
    setSelected(new Set())
    if (!event) return setData({ items: [], total: 0 })
    api.get('/api/admin/registrations', { event, status: 'confirmed', page, limit: 50 }).then((r) => setData(r.data)).catch((e) => toast.error(e.message))
  }, [api, toast, event, page])
  useEffect(() => { load() }, [load])

  async function run() {
    setBusy(true)
    try {
      const r = await api.post('/api/admin/rounds/final', { ids: [...selected], result })
      toast.success(`${r.data.updated} updated, ${r.data.skipped} unchanged`)
      setResult(''); load()
    } catch (e) { toast.error(e.message) }
    setBusy(false)
  }

  const columns = [
    { key: 'team', label: 'Team', render: (r) => r.teamName || r.name },
    { key: 'email', label: 'Leader', render: (r) => r.email },
    { key: 'final', label: 'Final', render: (r) => LABEL[r.roundStatus?.final] || 'Pending' },
  ]

  return (
    <section className="form">
      <h1>Round selection</h1>
      <label>Event
        <select value={event} onChange={(e) => { setEvent(e.target.value); setPage(1); setData({ items: [], total: 0 }) }}>
          <option value="">Choose an event</option>
          {events.map((e) => <option key={e._id} value={e._id}>{e.name}</option>)}
        </select>
      </label>
      {canEdit && (
        <p>
          <button type="button" className="btn btn--sm" disabled={!selected.size} onClick={() => setResult('selected')}>Select for Final ({selected.size})</button>{' '}
          <button type="button" className="btn btn--ghost btn--sm" disabled={!selected.size} onClick={() => setResult('not_selected')}>Mark not selected</button>
        </p>
      )}
      <DataTable caption="Confirmed teams" columns={columns} rows={data.items} total={data.total} page={page} pageSize={50} onPageChange={setPage}
        selectable={canEdit} selected={selected} onSelectedChange={setSelected} />
      <ConfirmDialog open={!!result} title={LABEL[result] || ''} busy={busy} onConfirm={run} onCancel={() => setResult('')}>
        <p>{selected.size} teams. Every member of a changed team gets a message and an email.</p>
      </ConfirmDialog>
    </section>
  )
}
