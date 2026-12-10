import { useState } from 'react'
import PromoCodeFields from './PromoCodeFields.jsx'
import { useAuth } from '../lib/AuthContext.jsx'
import { updatePromoCodes } from '../lib/api.js'
import { cleanCode, PROMO_FORMAT } from '../lib/promo.js'

/* Dashboard card: view the two promo codes, edit them until the first registration (profile.promoLocked). */
export default function PromoCodesCard() {
  const { profile, refreshProfile } = useAuth()
  const [v, setV] = useState({ crdrCode: profile.referredBy?.crdr || '', clubCode: profile.referredBy?.club || '' })
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')
  const [busy, setBusy] = useState(false)
  const locked = Boolean(profile.promoLocked)

  async function save(e) {
    e.preventDefault(); setErr(''); setOk('')
    const crdrCode = cleanCode(v.crdrCode), clubCode = cleanCode(v.clubCode)
    if ((crdrCode && !PROMO_FORMAT.test(crdrCode)) || (clubCode && !PROMO_FORMAT.test(clubCode))) return setErr('A promo code looks like ASF-XXXXXXXX.')
    setBusy(true)
    try { await updatePromoCodes({ crdrCode, clubCode }); await refreshProfile(); setOk('Promo codes saved.') } catch (x) { setErr(x.message) }
    setBusy(false)
  }

  return (
    <section className="panel" aria-labelledby="pc-title">
      <h2 className="h3" id="pc-title">Promo codes</h2>
      <form className="form" onSubmit={save}>
        <PromoCodeFields value={v} onChange={setV} disabled={locked} idPrefix="dash-promo" />
        {err && <p className="err" role="alert">{err}</p>}
        {ok && <p className="ok" role="status">{ok}</p>}
        {!locked && <div className="row"><button className="btn btn--sm" disabled={busy}>{busy ? 'Saving' : 'Save promo codes'}</button></div>}
      </form>
    </section>
  )
}
