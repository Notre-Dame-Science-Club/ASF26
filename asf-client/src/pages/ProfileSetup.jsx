import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PageHead from '../components/PageHead.jsx'
import InstitutionPicker from '../components/InstitutionPicker.jsx'
import { useAuth } from '../lib/AuthContext.jsx'
import { createProfile } from '../lib/api.js'
import { CLASSES, GENDERS, BLOOD_GROUPS } from '../data/site.js'

export default function ProfileSetup() {
  const navigate = useNavigate()
  const { firebaseUser, profile, loading, refreshProfile } = useAuth()
  const [f, setF] = useState({ name: '', phone: '', studentClass: '', gender: '', bloodGroup: '', address: '' })
  const [institution, setInstitution] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  useEffect(() => {
    if (loading) return
    if (!firebaseUser) navigate('/login', { replace: true })
    else if (profile) navigate('/dashboard', { replace: true })
  }, [loading, firebaseUser, profile])

  async function submit(e) {
    e.preventDefault(); setErr('')
    if (f.phone.replace(/\D/g, '').length < 10) return setErr('Enter a valid phone number.')
    if (!institution) return setErr('Pick your institution.')
    setBusy(true)
    try {
      await createProfile({ name: f.name, phone: f.phone, studentClass: f.studentClass, institution: institution._id, gender: f.gender, bloodGroup: f.bloodGroup, address: f.address })
      await refreshProfile()
      navigate('/dashboard')
    } catch (x) { setErr(x.message); setBusy(false) }
  }

  return (
    <>
      <PageHead kicker="Profile" title="Tell us about yourself" lede="Your institution cannot be changed later, so choose it carefully." />
      <section className="wrap narrow">
        <form className="panel form" onSubmit={submit}>
          <label>Full name<input value={f.name} onChange={set('name')} autoComplete="name" required /></label>
          <div className="grid2">
            <label>Phone number<input value={f.phone} onChange={set('phone')} type="tel" autoComplete="tel" required /></label>
            <label>Class<select value={f.studentClass} onChange={set('studentClass')} required><option value="">Choose your class</option>{CLASSES.map((c) => <option key={c}>{c}</option>)}</select></label>
          </div>
          <InstitutionPicker value={institution} onChange={setInstitution} />
          <div className="grid2">
            <label>Gender<select value={f.gender} onChange={set('gender')} required><option value="">Choose</option>{GENDERS.map((g) => <option key={g}>{g}</option>)}</select></label>
            <label>Blood group<select value={f.bloodGroup} onChange={set('bloodGroup')} required><option value="">Choose</option>{BLOOD_GROUPS.map((b) => <option key={b}>{b}</option>)}</select></label>
          </div>
          <label>Address<input value={f.address} onChange={set('address')} autoComplete="street-address" required /></label>
          {err && <p className="err" role="alert">{err}</p>}
          <div className="row"><button className="btn" disabled={busy}>Save profile</button></div>
        </form>
      </section>
    </>
  )
}
