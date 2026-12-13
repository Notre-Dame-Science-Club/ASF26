import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHead from '../components/PageHead.jsx'
import EventCard from '../components/EventCard.jsx'
import SubmissionsPanel from '../components/SubmissionsPanel.jsx'
import CompleteProfileCard from '../components/CompleteProfileCard.jsx'
import PromoCodesCard from '../components/PromoCodesCard.jsx'
import MyPassCard from '../components/pass/MyPassCard.jsx'
import ReceiptButton from '../components/pass/ReceiptButton.jsx'
import { useAuth } from '../lib/AuthContext.jsx'
import { takePending } from '../lib/pending.js'
import { getSegments, getMyRegistrations, getNotifications, getAnnouncements, cancelRegistration, markNotificationRead, markAllNotificationsRead, getMySubmissions } from '../lib/api.js'

const when = (d) => new Date(d).toLocaleDateString()
// Sub-segments that share a groupName (the Fr. Timm tracks) are shown together under one heading.
function groupSubs(list) {
  const out = []
  for (const s of list) {
    const g = s.groupName || ''
    const hit = g && out.find(([name]) => name === g)
    if (hit) hit[1].push(s); else out.push([g, [s]])
  }
  return out
}

export default function Dashboard() {
  const { profile } = useAuth()
  const [tab, setTab] = useState('events')
  const [openId] = useState(takePending) // the event the visitor clicked on the Events page
  const [segments, setSegments] = useState([])
  const [regs, setRegs] = useState([])
  const [notes, setNotes] = useState([])
  const [news, setNews] = useState([])
  const [subs, setSubs] = useState([])
  const [loading, setLoading] = useState(true)
  const [passKey, setPassKey] = useState(0) // bumped after a registration changes: a flagged event can upgrade the pass
  const [err, setErr] = useState('')
  const unread = notes.filter((n) => !n.isRead).length
  const tabs = [
    ['events', 'Events'], ['regs', 'My registrations'], ['subs', 'Submissions'],
    ['msgs', unread > 0 ? `Messages (${unread})` : 'Messages'],
  ]

  useEffect(() => {
    // The submissions route is optional: a failure must not hide the rest of the dashboard.
    const soft = (p) => p.catch(() => ({ data: [] }))
    Promise.all([getSegments(), getMyRegistrations(), getNotifications(), getAnnouncements(), soft(getMySubmissions())])
      .then(([a, b, c, d, e]) => { setSegments(a.data); setRegs(b.data); setNotes(c.data); setNews(d.data); setSubs(e.data || []); })
      .catch((x) => setErr(x.message))
      .finally(() => setLoading(false))
  }, [])

  const reload = () => Promise.all([getMyRegistrations(), getNotifications()])
    .then(([b, c]) => { setRegs(b.data); setNotes(c.data); setErr(''); setPassKey((k) => k + 1) })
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
        lede={`${profile.studentClass}, ${profile.institution?.name || 'your institution'}. Your category follows your class as of November 2026.`} noindex />
      <section className="wrap">
        {err && <p className="err" role="alert">{err}</p>}
        <CompleteProfileCard />
        <MyPassCard refreshKey={passKey} />
        <PromoCodesCard />
        {loading ? <p className="panel muted">Loading</p> : (<>
          <div className="tabs" role="tablist">
            {tabs.map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{label}</button>)}
          </div>

          {tab === 'events' && (segments.length ? segments.map((seg) => (
            <section key={seg._id} className="seg">
              <div className="seg__head"><div><h2 className="h2">{seg.name}</h2><p className="lede">{seg.description}</p></div></div>
              {seg.subSegments.length
                ? groupSubs(seg.subSegments).map(([group, list]) => {
                  const cards = list.map((s) => <EventCard key={s._id} subSegment={s} profile={profile} myRegistrations={regs} onDone={reload} autoOpen={openId === s._id} />)
                  return group ? <div key={group} className="subgroup"><h3 className="h3">{group}</h3><p className="muted">Each track is a separate registration. You can join every track your class fits.</p>{cards}</div> : cards
                })
                : <p className="muted">No events yet.</p>}
            </section>
          )) : <p className="panel muted">Registration has not opened yet. Read about every event on the <Link to="/segments">Segments page</Link>.</p>)}

          {tab === 'regs' && (regs.length ? (<>
            {regs.some((r) => r.registrationStatus === 'confirmed') && <ReceiptButton />}
            <ul className="notices">
              {regs.map((r) => (
                <li key={r._id} className="notice">
                  <div><b>{r.subSegment?.name}</b><span className="muted"> · {r.subSegment?.segmentName}</span></div>
                  <p className="badge">{r.myRole === 'leader' ? 'Leader' : 'Team member'}</p>
                  {r.registrationType === 'team' && <p className="muted">Team {r.teamName}: {[r.leader.name, ...r.teamMembers.map((m) => m.name)].join(', ')}</p>}
                  <p className={`badge badge--${r.registrationStatus}`}>{r.registrationStatus}</p>
                  <p className="muted">Payment: {r.paymentStatus.replace('_', ' ')}{typeof r.feeCharged === 'number' && r.feeCharged > 0 ? ` · Fee: ${r.feeCharged} BDT` : ''}</p>
                  {r.rejectionReason && <p className="err">Reason: {r.rejectionReason}</p>}
                  {r.myRole === 'leader' && (r.registrationStatus === 'pending' || r.paymentStatus === 'not_required') && (
                    <div><button type="button" className="btn btn--ghost btn--sm" onClick={() => cancel(r)}>Cancel</button></div>
                  )}
                </li>
              ))}
            </ul>
          </>) : <p className="panel muted">You have not registered for any event yet.</p>)}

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

        </>)}
      </section>
    </>
  )
}
