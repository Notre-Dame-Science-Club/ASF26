import { useEffect, useState } from 'react'
import PageHead from '../components/PageHead.jsx'
import EventCard from '../components/EventCard.jsx'
import { useAuth } from '../lib/AuthContext.jsx'
import { getSegments, getMyRegistrations, getNotifications, getAnnouncements, cancelRegistration, markNotificationRead, markAllNotificationsRead } from '../lib/api.js'

const TABS = ['Events', 'My registrations', 'Messages']
const when = (d) => new Date(d).toLocaleDateString()

export default function Dashboard() {
  const { profile } = useAuth()
  const [tab, setTab] = useState(0)
  const [segments, setSegments] = useState([])
  const [regs, setRegs] = useState([])
  const [notes, setNotes] = useState([])
  const [news, setNews] = useState([])
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')
  const unread = notes.filter((n) => !n.isRead).length

  useEffect(() => {
    Promise.all([getSegments(), getMyRegistrations(), getNotifications(), getAnnouncements()])
      .then(([a, b, c, d]) => { setSegments(a.data); setRegs(b.data); setNotes(c.data); setNews(d.data) })
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false))
  }, [])

  const reload = () => Promise.all([getMyRegistrations(), getNotifications()])
    .then(([b, c]) => { setRegs(b.data); setNotes(c.data); setErr('') })
    .catch((e) => setErr(e.message))
  const cancel = async (r) => {
    if (!window.confirm('Cancel this registration?')) return
    try { await cancelRegistration(r._id); await reload() } catch (e) { setErr(e.message) }
  }
  const read = (n) => {
    if (n.isRead) return
    setNotes((l) => l.map((x) => (x._id === n._id ? { ...x, isRead: true } : x)))
    markNotificationRead(n._id).catch((e) => setErr(e.message))
  }
  const readAll = () => markAllNotificationsRead().then(() => setNotes((l) => l.map((x) => ({ ...x, isRead: true })))).catch((e) => setErr(e.message))

  return (
    <>
      <PageHead kicker="Dashboard" title={`Hello, ${profile.name.split(' ')[0]}`} />
      <section className="wrap">
        {err && <p className="err" role="alert">{err}</p>}
        {loading ? <p className="panel muted">Loading</p> : (<>
          <div className="tabs" role="tablist">
            {TABS.map((t, i) => <button key={t} type="button" role="tab" aria-selected={tab === i} onClick={() => setTab(i)}>{i === 2 && unread > 0 ? `${t} (${unread})` : t}</button>)}
          </div>

          {tab === 0 && (segments.length ? segments.map((seg) => (
            <section key={seg._id} className="seg">
              <div className="seg__head"><div><h2 className="h2">{seg.name}</h2><p className="lede">{seg.description}</p></div></div>
              {seg.subSegments.length
                ? seg.subSegments.map((s) => <EventCard key={s._id} subSegment={s} profile={profile} myRegistrations={regs} onDone={reload} />)
                : <p className="muted">No events yet.</p>}
            </section>
          )) : <p className="panel muted">No events yet.</p>)}

          {tab === 1 && (regs.length ? (
            <ul className="notices">
              {regs.map((r) => (
                <li key={r._id} className="notice">
                  <div><b>{r.subSegment?.name}</b><span className="muted"> · {r.subSegment?.segmentName}</span></div>
                  <p className="badge">{r.myRole === 'leader' ? 'Leader' : 'Team member'}</p>
                  {r.registrationType === 'team' && <p className="muted">Team {r.teamName}: {[r.leader.name, ...r.teamMembers.map((m) => m.name)].join(', ')}</p>}
                  <p className={`badge badge--${r.registrationStatus}`}>{r.registrationStatus}</p>
                  <p className="muted">Payment: {r.paymentStatus.replace('_', ' ')}</p>
                  {r.rejectionReason && <p className="err">Reason: {r.rejectionReason}</p>}
                  {r.myRole === 'leader' && (r.registrationStatus === 'pending' || r.paymentStatus === 'not_required') && (
                    <div><button type="button" className="btn btn--ghost btn--sm" onClick={() => cancel(r)}>Cancel</button></div>
                  )}
                </li>
              ))}
            </ul>
          ) : <p className="panel muted">You have not registered for any event yet.</p>)}

          {tab === 2 && (<>
            <div className="row"><button type="button" className="btn btn--ghost btn--sm" disabled={unread === 0} onClick={readAll}>Mark all read</button></div>
            {notes.length ? (
              <ul className="notices">
                {notes.map((n) => (
                  <li key={n._id} className={`notice${n.isRead ? '' : ' unread'}`} onClick={() => read(n)} onKeyDown={(e) => { if (e.key === 'Enter') read(n) }} tabIndex={n.isRead ? undefined : 0}>
                    <div>{!n.isRead && <span className="dot" role="img" aria-label="Unread" />}<b>{n.title}</b></div>
                    <p>{n.message}</p>
                    <p className="muted">{when(n.createdAt)}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="panel muted">No messages yet.</p>}
            <section className="seg">
              <h2 className="h3">Announcements</h2>
              {news.length ? (
                <ul className="notices">
                  {news.map((a) => (
                    <li key={a._id} className="notice"><b>{a.title}</b><p>{a.content}</p><p className="muted">{when(a.publishedAt)}</p></li>
                  ))}
                </ul>
              ) : <p className="muted">No announcements yet.</p>}
            </section>
          </>)}
        </>)}
      </section>
    </>
  )
}
