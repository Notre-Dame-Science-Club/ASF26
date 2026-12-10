import { useEffect, useState } from 'react'
import PageHead from '../../components/PageHead.jsx'
import ApplicationCard from '../../components/crdr/ApplicationCard.jsx'
import ClubCard from '../../components/club/ClubCard.jsx'
import BulkTool from '../../components/portal/BulkTool.jsx'
import { PromoCard, CreditsList, RecognitionCard, PromoterAnnouncements } from '../../components/portal/PromoterBlocks.jsx'
import { getMyCrdrApplication, getMyClubApplication, getMyPromoter } from '../../lib/api.js'
import { PORTAL_INFO } from '../../lib/portals.js'
import '../../styles/crdr.css'
import '../../styles/club.css'

/* Behind PortalRoute. CR/DR (Step 6d) and Club (Step 7c): application card with status.
   Step 9c: promo code, credit counts, credited participants, recognition, certificate and announcements (approved only). */
export default function PortalDashboard({ portal }) {
  const info = PORTAL_INFO[portal]
  const [app, setApp] = useState(null)
  const [block, setBlock] = useState(null)
  const [err, setErr] = useState('')
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    let live = true
    const load = portal === 'crdr' ? getMyCrdrApplication : getMyClubApplication
    load().then(async (r) => {
      if (!live) return
      setApp(r.data)
      if (r.data?.status === 'approved') { try { const p = await getMyPromoter(); if (live) setBlock(p.data?.[portal] || null) } catch { /* the card below explains */ } }
      if (live) setLoaded(true)
    }).catch((e) => live && setErr(e.message))
    return () => { live = false }
  }, [portal])

  return (
    <>
      <PageHead kicker={info.short} title={`${info.short} dashboard`} noindex />
      <section className="wrap narrow crdr__dash">
        {err && <p className="err" role="alert">{err}</p>}
        {!loaded && !err && <p className="panel muted" role="status">Loading</p>}
        {loaded && !app && !err && <p className="panel muted">No application found for this account.</p>}
        {app && (portal === 'crdr' ? <ApplicationCard app={app} /> : <ClubCard app={app} />)}
        {app?.status === 'approved' && !block && !err && loaded && <p className="panel muted">Your approval is recorded. Your promo code could not be loaded right now. Refresh the page in a moment.</p>}
        {block?.promo && (<>
          <PromoCard promo={block.promo} />
          <CreditsList portal={portal} />
          {block.recognition && <RecognitionCard block={block} portal={portal} />}
          {portal === 'club' && block.promo.isActive && <BulkTool />}
        </>)}
        {app && app.status !== 'approved' && <p className="muted">Your promo code appears here after the organizers approve your application. We will email you.</p>}
        {loaded && app && <PromoterAnnouncements />}
      </section>
    </>
  )
}
