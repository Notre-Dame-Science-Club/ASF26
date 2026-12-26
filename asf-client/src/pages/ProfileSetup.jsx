import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import PageHead from '../components/PageHead.jsx'
import InstitutionPicker from '../components/InstitutionPicker.jsx'
import PromoCodeFields from '../components/PromoCodeFields.jsx'
import { placeSavedCode, clearSavedCode, cleanCode, PROMO_FORMAT } from '../lib/promo.js'
import ProfileExtraFields, { checkExtraFields } from '../components/ProfileExtraFields.jsx'
import { useAuth } from '../lib/AuthContext.jsx'
import { createProfile } from '../lib/api.js'
import { CLASSES, GENDERS, BLOOD_GROUPS } from '../data/site.js'
import { normalizeBdPhone, isFacebookUrl } from '../lib/validators.js'

export default function ProfileSetup() {
  const navigate = useNavigate()
  const { firebaseUser, profile, loading, refreshProfile } = useAuth()
  const [f, setF] = useState({ name: '', email: '', phone: '', studentClass: '', gender: '', bloodGroup: '', address: '' })
  const [extra, setExtra] = useState({ division: '', district: '', whatsapp: '', facebookUrl: '' })
  const [promo, setPromo] = useState({ crdrCode: '', clubCode: '' })
  const [institution, setInstitution] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  // A ?code= link: put the saved code in the box that matches its kind.
  useEffect(() => {
    placeSavedCode().then((hit) => {
      if (!hit) return
      setPromo((p) => (hit.kind === 'crdr' ? (p.crdrCode ? p : { ...p, crdrCode: hit.code }) : (p.clubCode ? p : { ...p, clubCode: hit.code })))
    })
  }, [])

  useEffect(() => {
    if (loading) return
    if (!firebaseUser) navigate('/login', { replace: true })
    else if (profile) navigate('/dashboard', { replace: true })
  }, [loading, firebaseUser, profile])

  async function submit(e) {
    e.preventDefault(); setErr('')
    const phone = normalizeBdPhone(f.phone.trim())
    if (!phone) return setErr('Enter a Bangladesh mobile number such as 01XXXXXXXXX.')
    if (!institution) return setErr('Pick your institution.')
    const bad = checkExtraFields(extra, { normalizeBdPhone, isFacebookUrl })
    if (bad) return setErr(bad)
    const crdrCode = cleanCode(promo.crdrCode), clubCode = cleanCode(promo.clubCode)
    if ((crdrCode && !PROMO_FORMAT.test(crdrCode)) || (clubCode && !PROMO_FORMAT.test(clubCode))) return setErr('A promo code looks like ASF-XXXXXXXX.')
    setBusy(true)
    try {
      const whatsapp = normalizeBdPhone(extra.whatsapp.trim())
      await createProfile({
        ...(firebaseUser?.email ? {} : { email: f.email.trim().toLowerCase() }),
        name: f.name.trim(), phone, studentClass: f.studentClass, institution: institution._id, gender: f.gender, bloodGroup: f.bloodGroup, address: f.address.trim(),
        division: extra.division, district: extra.district,
        ...(crdrCode ? { crdrCode } : {}), ...(clubCode ? { clubCode } : {}),
        ...(whatsapp ? { whatsapp } : {}), ...(extra.facebookUrl.trim() ? { facebookUrl: extra.facebookUrl.trim() } : {}),
      })
      clearSavedCode()
      await refreshProfile()
      navigate('/dashboard')
    } catch (x) { setErr(x.errors?.length ? x.errors.map((e) => e.message).join(' ') : x.message); setBusy(false) }
  }

  return (
    <>
      <PageHead kicker="Profile" title="Tell us about yourself" lede="Your institution cannot be changed later, so choose it carefully." noindex />
      <section className="wrap narrow">
        <form className="panel form" onSubmit={submit}>
          <label>Full name<input value={f.name} onChange={set('name')} autoComplete="name" required /></label>
          {!firebaseUser?.email && (
            <label>Email<input value={f.email} onChange={set('email')} type="email" autoComplete="email" required /></label>
          )}
          <div className="grid2">
            <label>Phone number<input value={f.phone} onChange={set('phone')} type="tel" autoComplete="tel" placeholder="01XXXXXXXXX" required /></label>
            <label>Class<select value={f.studentClass} onChange={set('studentClass')} required><option value="">Choose your class</option>{CLASSES.map((c) => <option key={c}>{c}</option>)}</select></label>
          </div>
          <InstitutionPicker value={institution} onChange={setInstitution} />
          <div className="grid2">
            <label>Gender<select value={f.gender} onChange={set('gender')} required><option value="">Choose</option>{GENDERS.map((g) => <option key={g}>{g}</option>)}</select></label>
            <label>Blood group<select value={f.bloodGroup} onChange={set('bloodGroup')} required><option value="">Choose</option>{BLOOD_GROUPS.map((b) => <option key={b}>{b}</option>)}</select></label>
          </div>
          <ProfileExtraFields value={extra} onChange={setExtra} phone={normalizeBdPhone(f.phone.trim()) || ''} idPrefix="setup" />
          <label>Address<input value={f.address} onChange={set('address')} autoComplete="street-address" required /></label>
          <PromoCodeFields value={promo} onChange={setPromo} idPrefix="setup-promo" />
          {err && <p className="err" role="alert">{err}</p>}
          <div className="row"><button className="btn" disabled={busy}>Save profile</button></div>
          <p className="muted">Not registering as a participant? <Link to="/start">Choose a different role</Link></p>
        </form>
      </section>
    </>
  )
}
