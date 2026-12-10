import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { TextField, SelectField, TextArea, RadioField, CheckField, ImageField, FormSteps, StepActions, ErrorSummary, SuccessCard } from '../form/index.js'
import { errorsFromApi } from '../../lib/formErrors.js'
import { searchInstitutions, submitClubApplication } from '../../lib/api.js'
import { STEPS, FIELD_STEP, CLUB_CATEGORIES, YES_NO, loadDraft, saveDraft, clearDraft, validateStep, validateAll, toPayload } from '../../lib/clubForm.js'
import { CLUB_CONSENT, CLUB_DONE, CLUB_STATUS } from '../../data/clubContent.js'

const LABELS = {
  clubName: 'Club name', instituteName: 'Institute name', clubCategory: 'Club category', categoryOther: 'Category', logoUrl: 'Club logo', facebookPageUrl: 'Official Facebook page',
  clubEmail: 'Club email', location: 'Location', websiteUrl: 'Website link',
  repName: 'Representative full name', repDesignation: 'Current designation', repEmail: 'Representative email', repPhone: 'Contact number',
  participantsCount: 'Participants you can bring', promotionPlan: 'Promotion plan', offlineBooth: 'Offline registration booth', socialPostsCount: 'Social media posts',
  establishedYear: 'Year established', memberCount: 'Number of members', previousExperience: 'Previous promotional experience', consentAccurate: 'Confirmation',
}

// Institute name suggestions from the existing list (free text is still allowed).
function useInstitutionHints(text) {
  const [names, setNames] = useState([])
  const q = text.trim()
  useEffect(() => {
    if (q.length < 3) { setNames([]); return }
    let live = true
    const timer = setTimeout(() => { searchInstitutions(q).then((r) => live && setNames((r.data || []).slice(0, 8).map((i) => i.name))).catch(() => live && setNames([])) }, 300)
    return () => { live = false; clearTimeout(timer) }
  }, [q])
  return names
}

export default function ClubForm({ email }) {
  // The representative's email starts as the Google email; they can use a different one (the Google account still owns the dashboard).
  const [d, setD] = useState(() => { const x = loadDraft(); return { ...x, repEmail: x.repEmail || email || '' } })
  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState({})
  const [focusKey, setFocusKey] = useState(0)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [problem, setProblem] = useState('')
  const [done, setDone] = useState(null)
  const sending = useRef(false)
  const top = useRef(null)
  const hints = useInstitutionHints(d.instituteName)

  useEffect(() => { saveDraft(d) }, [d])
  const first = useRef(true)
  useEffect(() => { if (first.current) { first.current = false; return } top.current?.scrollIntoView({ block: 'start' }) }, [step])

  const set = (name) => (value) => {
    setD((p) => ({ ...p, [name]: value, ...(name === 'clubCategory' && value !== 'Other' ? { categoryOther: '' } : {}) }))
    setErrors((p) => (p[name] ? { ...p, [name]: '' } : p))
  }

  function fail(e) { setErrors(e); setFocusKey((k) => k + 1) }
  function next() {
    const e = validateStep(step, d)
    if (Object.values(e).some(Boolean)) return fail(e)
    setErrors({}); setProblem(''); setStep(step + 1)
  }

  async function submit(ev) {
    ev.preventDefault()
    if (sending.current) return
    const all = validateAll(d)
    if (Object.values(all).some(Boolean)) {
      const firstName = Object.keys(all).find((k) => all[k])
      setStep(FIELD_STEP[firstName] ?? 0)
      return fail(all)
    }
    sending.current = true; setBusy(true); setProblem(''); setErrors({})
    try {
      const res = await submitClubApplication(toPayload(d))
      clearDraft()
      setDone(res.data)
    } catch (x) {
      if (x.errors?.length) {
        const e = errorsFromApi(x)
        const firstName = Object.keys(e)[0]
        setStep(FIELD_STEP[firstName] ?? step)
        fail(e)
      } else if (x.code === 'PORTAL_NOT_OPEN' || x.code === 'PORTAL_CLOSED') setProblem(`${x.message}. Please reload the page for the latest status.`)
      else setProblem(x.message || 'Could not submit. Please try again.')
    } finally { sending.current = false; setBusy(false) }
  }

  const categories = useMemo(() => CLUB_CATEGORIES, [])

  if (done) return (
    <SuccessCard
      title={CLUB_DONE.title} message={CLUB_DONE.message} status={CLUB_STATUS.pending}
      details={[
        { label: 'Application ID', value: done.applicationCode, strong: true },
        { label: 'Club Name', value: done.clubName },
        { label: 'Institute', value: done.institution },
        { label: 'Representative', value: done.representative },
      ]}
    >
      <Link to="/club/dashboard" className="btn">Open my dashboard</Link>
      <Link to="/" className="btn btn--ghost">Back to home</Link>
    </SuccessCard>
  )

  const e = errors
  return (
    <form className="panel crdr__form" noValidate onSubmit={submit} ref={top} aria-labelledby="club-form-h">
      <h2 className="h3" id="club-form-h">Club Partner application</h2>
      <FormSteps steps={STEPS} current={step} onGo={(i) => { setErrors({}); setStep(i) }} label="Application sections" />
      <ErrorSummary errors={e} labels={LABELS} focusKey={focusKey} />
      {problem && <p className="err" role="alert">{problem}</p>}

      {step === 0 && (
        <fieldset className="crdr__grid"><legend className="h3">A. Club Information</legend>
          <TextField name="clubName" label="Club name" required value={d.clubName} onChange={set('clubName')} error={e.clubName} maxLength={100} />
          <TextField name="instituteName" label="Institute name" required value={d.instituteName} onChange={set('instituteName')} error={e.instituteName} list="club-inst" autoComplete="off" maxLength={120} hint="Pick a suggestion or type the full name." />
          <datalist id="club-inst">{hints.map((n) => <option key={n} value={n} />)}</datalist>
          <SelectField name="clubCategory" label="Club category" required value={d.clubCategory} onChange={set('clubCategory')} options={categories} error={e.clubCategory} />
          {d.clubCategory === 'Other' && <TextField name="categoryOther" label="Please specify" required value={d.categoryOther} onChange={set('categoryOther')} error={e.categoryOther} maxLength={60} />}
          <ImageField name="logoUrl" label="Club logo" required purpose="club_logo" value={d.logoUrl} onChange={set('logoUrl')} onBusyChange={setUploading} error={e.logoUrl}
            hint="A clear, square-ish logo. It is used on festival material. No SVG." previewAlt="Your club logo" />
          <TextField name="facebookPageUrl" label="Official Facebook page" required type="url" inputMode="url" value={d.facebookPageUrl} onChange={set('facebookPageUrl')} error={e.facebookPageUrl} hint="For example https://www.facebook.com/yourclub" />
          <TextField name="clubEmail" label="Club email" required type="email" inputMode="email" autoComplete="off" value={d.clubEmail} onChange={set('clubEmail')} error={e.clubEmail} hint="The club's official email. Approval and rejection emails go here. Each club email can be used once." />
          <TextField name="location" label="Location" required value={d.location} onChange={set('location')} error={e.location} maxLength={120} hint="Area and city or district." />
          <TextField name="websiteUrl" label="Website link" optional type="url" inputMode="url" value={d.websiteUrl} onChange={set('websiteUrl')} error={e.websiteUrl} />
        </fieldset>
      )}

      {step === 1 && (
        <fieldset className="crdr__grid"><legend className="h3">B. Representative Information</legend>
          <p className="crdr__note">You are signed in as {email}. This Google account will own the club dashboard.</p>
          <TextField name="repName" label="Representative full name" required value={d.repName} onChange={set('repName')} error={e.repName} autoComplete="name" maxLength={80} />
          <TextField name="repDesignation" label="Current designation" required value={d.repDesignation} onChange={set('repDesignation')} error={e.repDesignation} maxLength={60} hint="For example President, General Secretary." />
          <TextField name="repEmail" label="Email address" required type="email" inputMode="email" value={d.repEmail} onChange={set('repEmail')} error={e.repEmail} hint="Starts as your Google email. You may use a different contact email; it is copied on club emails." />
          <TextField name="repPhone" label="Contact number" required inputMode="tel" autoComplete="tel" value={d.repPhone} onChange={set('repPhone')} error={e.repPhone} hint="Bangladesh mobile, for example 01712345678." />
        </fieldset>
      )}

      {step === 2 && (
        <fieldset className="crdr__grid"><legend className="h3">C. Participation &amp; Promotion</legend>
          <TextField name="participantsCount" label="How many participants can you bring to the festival?" required inputMode="numeric" value={d.participantsCount} onChange={set('participantsCount')} error={e.participantsCount} hint="A whole number from 1 to 10000." />
          <TextArea name="promotionPlan" label="How do you plan to promote the festival?" required value={d.promotionPlan} onChange={set('promotionPlan')} maxChars={1500} minChars={30} error={e.promotionPlan} />
          <RadioField name="offlineBooth" label="Can you set up an offline registration booth in your campus?" required value={d.offlineBooth} onChange={set('offlineBooth')} options={YES_NO} error={e.offlineBooth} />
          <TextField name="socialPostsCount" label="How many social media posts can you give from your club page regarding registration of the festival?" required inputMode="numeric" value={d.socialPostsCount} onChange={set('socialPostsCount')} error={e.socialPostsCount} hint="A whole number from 0 to 100." />
          <TextField name="establishedYear" label="When was your club established?" optional inputMode="numeric" value={d.establishedYear} onChange={set('establishedYear')} error={e.establishedYear} hint="Year, 1900 to 2026." />
          <TextField name="memberCount" label="How many members do you have now?" optional inputMode="numeric" value={d.memberCount} onChange={set('memberCount')} error={e.memberCount} />
          <TextArea name="previousExperience" label="Previous promotional experience" optional value={d.previousExperience} onChange={set('previousExperience')} maxChars={1000} error={e.previousExperience} />
          <CheckField name="consentAccurate" label={CLUB_CONSENT} checked={d.consentAccurate} onChange={set('consentAccurate')} error={e.consentAccurate} />
        </fieldset>
      )}

      <StepActions index={step} count={STEPS.length} busy={busy || uploading} onBack={() => { setErrors({}); setStep(step - 1) }} onNext={next} submitLabel="Submit Application" />
      {uploading && <p className="muted" role="status">Wait for the logo upload to finish.</p>}
    </form>
  )
}
