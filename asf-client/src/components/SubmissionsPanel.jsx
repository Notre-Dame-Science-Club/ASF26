import { useState } from 'react'
import { ALL_EVENTS, matchKey } from '../data/events.js'
import { createSubmission, updateSubmission, deleteSubmission } from '../lib/api.js'

const STATUS = { pending: 'Received', under_review: 'Under review', accepted: 'Accepted', rejected: 'Not accepted' }
const BADGE = { pending: '', under_review: 'pending', accepted: 'confirmed', rejected: 'rejected' }
const isUrl = (v) => { try { return ['http:', 'https:'].includes(new URL(v).protocol) } catch { return false } }

/* Webpage Design needs three links but the API stores one link plus a note,
   so the first link goes in submissionURL and the rest are written into the note. */
function pack(labels, links, note) {
  if (!labels) return { submissionURL: links[0].trim(), description: note.trim() }
  const rest = labels.slice(1).map((l, i) => `${l}: ${links[i + 1].trim()}`).join('\n')
  return { submissionURL: links[0].trim(), description: [rest, note.trim()].filter(Boolean).join('\n') }
}

function Form({ reg, info, existing, onDone, onCancel }) {
  const labels = info.multiLink
  const n = labels ? labels.length : 1
  const [title, setTitle] = useState(existing?.title || '')
  const [links, setLinks] = useState(() => Array.from({ length: n }, (_, i) => (i === 0 ? existing?.submissionURL || '' : '')))
  const [note, setNote] = useState(labels ? '' : existing?.description || '')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault(); setErr('')
    if (!title.trim()) return setErr('Give your submission a title.')
    if (links.some((l) => !isUrl(l.trim()))) return setErr('Enter a full link that starts with https://')
    const body = pack(labels, links, note)
    setBusy(true)
    try {
      if (existing) await updateSubmission(existing._id, { title: title.trim(), ...body })
      else await createSubmission({ registrationId: reg._id, roundType: 'Online submission', title: title.trim(), ...body })
      await onDone()
    } catch (x) { setErr(x.message); setBusy(false) }
  }

  return (
    <form className="form" onSubmit={submit}>
      <label>Title<input value={title} onChange={(e) => setTitle(e.target.value)} required /></label>
      {links.map((v, i) => (
        <label key={i}>{labels ? labels[i] : 'Link (Google Drive or hosting link)'}
          <input type="url" value={v} onChange={(e) => setLinks(links.map((x, j) => (j === i ? e.target.value : x)))} placeholder="https://" required />
        </label>
      ))}
      <label>Note (optional)<textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      <p className="muted">{info.deadline ? `Deadline: ${info.deadline}. ` : ''}Make sure sharing is set to "Anyone with the link can view". You can edit or remove a submission until the organizers start reviewing it.</p>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="row">
        <button className="btn btn--sm" disabled={busy}>{existing ? 'Save changes' : 'Send submission'}</button>
        {onCancel && <button type="button" className="btn btn--ghost btn--sm" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  )
}

export default function SubmissionsPanel({ registrations, submissions, onChange }) {
  const [editing, setEditing] = useState(null)
  const [err, setErr] = useState('')
  // Only team leaders can submit, and only for online events that take a portal link.
  const items = registrations
    .filter((r) => r.myRole === 'leader' && r.registrationStatus !== 'rejected')
    .map((r) => ({ reg: r, info: ALL_EVENTS.find((e) => e.submit === 'portal' && matchKey(e.name) === matchKey(r.subSegment?.name || '')) }))
    .filter((x) => x.info)

  const remove = async (s) => {
    if (!window.confirm('Remove this submission?')) return
    try { await deleteSubmission(s._id); await onChange() } catch (e) { setErr(e.message) }
  }

  if (!items.length) return <p className="panel muted">Submissions are for online events such as Digital Poster Design, Sci-Lens, Theorem Vault, Webpage Design and Solid Forge. Register for one of them and it will appear here.</p>

  return (
    <>
      {err && <p className="err" role="alert">{err}</p>}
      <ul className="notices">
        {items.map(({ reg, info }) => {
          const sub = submissions.find((s) => String(s.registrationId) === String(reg._id))
          const editable = sub?.submissionStatus === 'pending'
          return (
            <li key={reg._id} className="notice">
              <div><b>{info.name}</b>{info.sub && <span className="muted"> · {info.sub}</span>}</div>
              {reg.registrationStatus === 'pending' && <p className="muted">Your registration is still being checked. You can send your work now.</p>}
              {sub && editing !== sub._id && (<>
                <p className={`badge badge--${BADGE[sub.submissionStatus]}`}>{STATUS[sub.submissionStatus]}</p>
                <p><b>{sub.title}</b></p>
                <p><a href={sub.submissionURL} target="_blank" rel="noopener noreferrer">{sub.submissionURL}</a></p>
                {sub.description && <p className="muted pre">{sub.description}</p>}
                {editable && (
                  <div className="row">
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => setEditing(sub._id)}>Edit</button>
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => remove(sub)}>Remove</button>
                  </div>
                )}
              </>)}
              {sub && editing === sub._id && <Form reg={reg} info={info} existing={sub} onCancel={() => setEditing(null)} onDone={async () => { setEditing(null); await onChange() }} />}
              {!sub && <Form reg={reg} info={info} onDone={onChange} />}
            </li>
          )
        })}
      </ul>
    </>
  )
}
