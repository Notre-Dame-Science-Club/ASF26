import { useState } from 'react'
import ProfileExtraFields, { checkExtraFields } from './ProfileExtraFields.jsx'
import { useAuth } from '../lib/AuthContext.jsx'
import { updateMyProfile } from '../lib/api.js'
import { normalizeBdPhone, isFacebookUrl } from '../lib/validators.js'
import { BLOOD_GROUPS } from '../data/site.js'

// Step 10d: gentle prompt for profiles made before Step 10 (no division / district yet).
// Shown only while profile.profileIncomplete is true. It never blocks the dashboard.
// Step 13: a student pre-registered by a club (profile.preRegistered) also adds blood group and address here.
export default function CompleteProfileCard() {
  const { profile, refreshProfile } = useAuth()
  const [extra, setExtra] = useState({ division: profile.division || '', district: profile.district || '', whatsapp: profile.whatsapp || '', facebookUrl: profile.facebookUrl || '' })
  const [more, setMore] = useState({ bloodGroup: profile.bloodGroup || '', address: profile.address || '' })
  const [open, setOpen] = useState(profile.preRegistered === true)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  if (!profile.profileIncomplete) return null

  async function save(e) {
    e.preventDefault(); setErr('')
    const bad = checkExtraFields(extra, { normalizeBdPhone, isFacebookUrl })
    if (bad) return setErr(bad)
    if (profile.preRegistered && (!more.bloodGroup || more.address.trim().length < 3)) return setErr('Please choose your blood group and add your address.')
    setBusy(true)
    try {
      const whatsapp = normalizeBdPhone(extra.whatsapp.trim())
      await updateMyProfile({
        division: extra.division, district: extra.district,
        whatsapp: whatsapp || '', facebookUrl: extra.facebookUrl.trim(), // empty string removes the value on the server
        ...(profile.preRegistered ? { bloodGroup: more.bloodGroup, address: more.address.trim() } : {}),
      })
      await refreshProfile()
    } catch (x) { setErr(x.errors?.length ? x.errors.map((m) => m.message).join(' ') : x.message); setBusy(false) }
  }

  return (
    <aside className="panel" aria-labelledby="cp-title">
      <h2 className="h3" id="cp-title">Complete your profile</h2>
      {profile.preRegistered
        ? <p className="muted">Your club registered you for the festival and your account is ready. Please add the few details we still need. Your registrations are not affected.</p>
        : <p className="muted">We added a few new details (division, district, WhatsApp and Facebook). Please add them when you have a minute. Your registrations are not affected.</p>}
      {!open ? <div className="row"><button type="button" className="btn btn--sm" onClick={() => setOpen(true)}>Add details</button></div> : (
        <form className="form" onSubmit={save}>
          <ProfileExtraFields value={extra} onChange={setExtra} phone={profile.phone || ''} idPrefix="complete" />
          {profile.preRegistered && (
            <>
              <div className="fld">
                <label className="fld__label" htmlFor="complete-blood">Blood group</label>
                <select id="complete-blood" value={more.bloodGroup} onChange={(e) => setMore({ ...more, bloodGroup: e.target.value })}>
                  <option value="">Choose</option>
                  {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <div className="fld">
                <label className="fld__label" htmlFor="complete-address">Address</label>
                <input id="complete-address" type="text" maxLength={300} value={more.address} onChange={(e) => setMore({ ...more, address: e.target.value })} />
              </div>
            </>
          )}
          {err && <p className="err" role="alert">{err}</p>}
          <div className="row"><button className="btn" disabled={busy}>{busy ? 'Saving' : 'Save details'}</button></div>
        </form>
      )}
    </aside>
  )
}
