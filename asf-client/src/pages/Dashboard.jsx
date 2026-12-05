import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHead from '../components/PageHead.jsx'
import EventCard from '../components/EventCard.jsx'
import SubmissionsPanel from '../components/SubmissionsPanel.jsx'
import PromoterPanel from '../components/PromoterPanel.jsx'
import { useAuth } from '../lib/AuthContext.jsx'
import { takePending } from '../lib/pending.js'
import { getSegments, getMyRegistrations, getNotifications, getAnnouncements, cancelRegistration, markNotificationRead, markAllNotificationsRead, getMySubmissions, getMyPromoCodes, getMyReferralRecords } from '../lib/api.js'

const when = (d) => new Date(d).toLocaleDateString()
const PROMOTER_ROLES = ['cr', 'dr', 'club_partner']

export default function Dashboard() {
  const { profile } = useAuth()
  const [tab, setTab] = useState('events')
  const [openId] = useState(takePending) // the event the visitor clicked on the Events page
  const [segments, setSegments] = useState([])
  const [regs, setRegs] = useState([])
  const [notes, setNotes] = useState([])
  const [news, setNews] = useState([])
  const [subs, setSubs] = useState([])
  const [codes, setCodes] = useState([])
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')
  const unread = notes.filter((n) => !n.isRead).length
  // Someone is a promoter once they hold a promo code, or the admin has set their role.
  const promoter = codes.length > 0 || PROMOTER_ROLES.includes(profile.role)
  const tabs = [
    ['events', 'Events'], ['regs', 'My registrations'], ['subs', 'Submissions'],
    ['msgs', unread > 0 ? `Messages (${unread})` : 'Messages'],
    ...(promoter ? [['promo', 'Promoter']] : []),
  ]

  useEffect(() => {
    // Promo code, referral and submission routes are optional: a failure must not hide the rest of the dashboard.
    const soft = (p) => p.catch(() => ({ data: [] }))
    Promise.all([getSegments(), getMyRegistrations(), getNotifications(), getAnnouncements(), soft(getMySubmissions()), soft(getMyPromoCodes()), soft(getMyReferralRecords())])
      .then(([a, b, c, d, e, f, g]) => { setSegments(a.data); setRegs(b.data); setNotes(c.data); setNews(d.data); setSubs(e.data || []); setCodes(f.data || []); setRecords(g.data || []) })
      .catch((x) => setErr(x.message))
      .finally(() => setLoading(false))
  }, [])

  const reload = () => Promise.all([getMyRegistrations(), getNotifications()])
    .then(([b, c]) => { setRegs(b.data); setNotes(c.data); setErr('') })
    .catch((e) => setErr(e.message))
  const reloadSubs = () => getMySubmissions().then((r) => setSubs(r.data || [])).catch((e) => setErr(e.message))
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
      <PageHead kicker="Dashboard" title={`Hello, ${profile.name.split(' ')[0]}`}
        lede={`${profile.studentClass}, ${profile.institution?.name || 'your institution'}. Your category follows your class as of November 2026.`} />
      <section className="wrap">
        {err && <p className="err" role="alert">{err}</p>}
        {loading ? <p className="panel muted">Loading</p> : (<>
          <div className="tabs" role="tablist">
            {tabs.map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{label}</button>)}
          </div>

          {tab === 'events' && (segments.length ? segments.map((seg) => (
            <section key={seg._id} className="seg">
              <div className="seg__head"><div><h2 className="h2">{seg.name}</h2><p className="lede">{seg.description}</p></div></div>
              {seg.subSegments.length
                ? seg.subSegments.map((s) => <EventCard key={s._id} subSegment={s} profile={profile} myRegistrations={regs} onDone={reload} autoOpen={openId === s._id} />)
                : <p className="muted">No events yet.</p>}
            </section>
          )) : <p className="panel muted">Registration has not opened yet. Read about every event on the <Link to="/events">Events page</Link>.</p>)}

          {tab === 'regs' && (regs.length ? (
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

          {tab === 'subs' && <SubmissionsPanel registrations={regs} submissions={subs} onChange={reloadSubs} />}

          {tab === 'msgs' && (<>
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

          {tab === 'promo' && <PromoterPanel codes={codes} records={records} />}

          {!promoter && (
            <p className="muted dash__foot">Want to bring your campus or club to the festival? <Link to="/apply">Apply as a CR, DR or club partner</Link>.</p>
          )}
        </>)}
      </section>
    </>
  )
}
