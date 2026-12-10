import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { TextField, SelectField, TextArea, RadioField, CheckField, ImageField, FormSteps, StepActions, ErrorSummary, SuccessCard } from '../form/index.js'
import { errorsFromApi } from '../../lib/formErrors.js'
import { searchInstitutions, submitCrdrApplication } from '../../lib/api.js'
import {
  STEPS, FIELD_STEP, POSITION_OPTIONS, INSTITUTION_TYPES, GROUPS, REACH_OPTIONS, CLASS_OPTIONS, YES_NO, DHAKA_DISTRICTS, DR_DIVISIONS, DISTRICTS_BY_DIVISION,
  loadDraft, saveDraft, clearDraft, validateStep, validateAll, toPayload,
} from '../../lib/crdrForm.js'
import { CRDR_CONSENTS, CRDR_DONE, CRDR_QUESTIONS, CRDR_STATUS } from '../../data/crdrContent.js'

const LABELS = {
  position: 'Position', fullName: 'Full name', phone: 'Phone number', whatsapp: 'WhatsApp number', facebookUrl: 'Facebook profile link', photoUrl: 'Profile photograph',
  division: 'Division', district: 'District', institutionName: 'Institution name', institutionType: 'Institution type', classLevel: 'Current class / level', group: 'Group',
  hasVolunteered: 'Volunteer experience', experienceDescription: 'Previous experience', hasEventExperience: 'Festival or competition experience', reachBand: 'Students you can reach',
  promotionPlan: 'Promotion plan', motivation: 'Why you want to be a CR/DR', drParticipationPlan: 'Online Divisional Round plan',
  consentAccurate: 'Confirmation 1', consentDuties: 'Confirmation 2', consentPromote: 'Confirmation 3', consentGuidelines: 'Confirmation 4',
}

// Institution name suggestions from the existing list (free text is still allowed).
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

export default function CrdrForm({ email }) {
  const [d, setD] = useState(loadDraft)
  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState({})
  const [focusKey, setFocusKey] = useState(0)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [problem, setProblem] = useState('')
  const [done, setDone] = useState(null)
  const sending = useRef(false)
  const top = useRef(null)
  const hints = useInstitutionHints(d.institutionName)

  useEffect(() => { saveDraft(d) }, [d])
  const first = useRef(true)
  useEffect(() => { if (first.current) { first.current = false; return } top.current?.scrollIntoView({ block: 'start' }) }, [step])

  const set = (name) => (value) => {
    setD((p) => {
      const next = { ...p, [name]: value }
      if (name === 'position') { next.division = ''; next.district = ''; next.drParticipationPlan = '' }
      if (name === 'division') next.district = ''
      if (name === 'institutionType') next.classLevel = ''
      if (name === 'sameWhatsapp') next.whatsapp = value ? p.phone : ''
      if (name === 'phone' && p.sameWhatsapp) next.whatsapp = value
      return next
    })
    setErrors((p) => (p[name] ? { ...p, [name]: '' } : p))
  }

  function fail(e) {
    setErrors(e)
    setFocusKey((k) => k + 1)
  }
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
      const res = await submitCrdrApplication(toPayload(d))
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

  const isDr = d.position === 'dr'
  const districts = useMemo(() => (isDr ? (DISTRICTS_BY_DIVISION[d.division] || []) : DHAKA_DISTRICTS), [isDr, d.division])

  if (done) return (
    <SuccessCard
      title={CRDR_DONE.title} message={CRDR_DONE.message} status={CRDR_STATUS.pending}
      details={[
        { label: 'Application ID', value: done.applicationCode, strong: true },
        { label: 'Applicant Name', value: done.name },
        { label: 'Applied Position', value: done.position === 'dr' ? 'DR (Divisional Representative)' : 'CR (Campus Representative)' },
        { label: 'Institution Name', value: done.institution },
      ]}
    >
      <Link to="/cr-dr/dashboard" className="btn">Open my dashboard</Link>
      <Link to="/" className="btn btn--ghost">Back to home</Link>
    </SuccessCard>
  )

  const e = errors
  return (
    <form className="panel crdr__form" noValidate onSubmit={submit} ref={top} aria-labelledby="crdr-form-h">
      <h2 className="h3" id="crdr-form-h">Application form</h2>
      <RadioField name="position" label="Which position are you applying for?" required value={d.position} onChange={set('position')} options={POSITION_OPTIONS} error={e.position}
        hint="CR: your institution is in Dhaka Division. DR: your institution is outside Dhaka Division." />
      {!d.position ? <p className="muted crdr__pick">Choose a position to start the form.</p> : (
        <>
          <FormSteps steps={STEPS} current={step} onGo={(i) => { setErrors({}); setStep(i) }} label="Application sections" />
          <ErrorSummary errors={e} labels={LABELS} focusKey={focusKey} />
          {problem && <p className="err" role="alert">{problem}</p>}

          {step === 0 && (
            <fieldset className="crdr__grid"><legend className="h3">A. Personal Information</legend>
              <TextField name="fullName" label="Full name" required value={d.fullName} onChange={set('fullName')} error={e.fullName} autoComplete="name" maxLength={80} />
              <TextField name="email" label="Email address" value={email} readOnly hint="Taken from your Google account." />
              <TextField name="phone" label="Phone number" required inputMode="tel" autoComplete="tel" value={d.phone} onChange={set('phone')} error={e.phone} hint="Bangladesh mobile, for example 01712345678." />
              <div>
                <TextField name="whatsapp" label="WhatsApp number" optional inputMode="tel" value={d.whatsapp} onChange={set('whatsapp')} error={e.whatsapp} readOnly={d.sameWhatsapp} />
                <CheckField name="sameWhatsapp" label="Same as phone number" checked={d.sameWhatsapp} onChange={set('sameWhatsapp')} />
              </div>
              <TextField name="facebookUrl" label="Facebook profile URL" required type="url" inputMode="url" value={d.facebookUrl} onChange={set('facebookUrl')} error={e.facebookUrl} hint="For example https://www.facebook.com/your.name. The organizers open it while reviewing." />
              <ImageField name="photoUrl" label="Profile photograph" required purpose="crdr_photo" value={d.photoUrl} onChange={set('photoUrl')} onBusyChange={setUploading} error={e.photoUrl}
                hint="A clear photo of your face. Large photos are shrunk automatically." previewAlt="Your profile photograph" />
            </fieldset>
          )}

          {step === 1 && (
            <fieldset className="crdr__grid"><legend className="h3">B. Academic &amp; Institutional Information</legend>
              {isDr
                ? <SelectField name="division" label="Division" required value={d.division} onChange={set('division')} options={DR_DIVISIONS} error={e.division} hint="The division of your institution. Dhaka Division is not available for DR." />
                : <p className="crdr__note">Your institution must be located in Dhaka Division.</p>}
              <SelectField name="district" label="District" required value={d.district} onChange={set('district')} options={districts} disabled={isDr && !d.division} error={e.district} placeholder={isDr && !d.division ? 'Choose a division first' : 'Choose'} />
              <TextField name="institutionName" label="Institution name" required value={d.institutionName} onChange={set('institutionName')} error={e.institutionName} list="crdr-inst" autoComplete="off" maxLength={120} hint="Pick a suggestion or type the full name." />
              <datalist id="crdr-inst">{hints.map((n) => <option key={n} value={n} />)}</datalist>
              <RadioField name="institutionType" label="Institution type" required value={d.institutionType} onChange={set('institutionType')} options={INSTITUTION_TYPES} error={e.institutionType} />
              {d.institutionType === 'School'
                ? <SelectField name="classLevel" label="Current class" required value={d.classLevel} onChange={set('classLevel')} options={CLASS_OPTIONS} error={e.classLevel} />
                : <TextField name="classLevel" label="Current class / academic level" required value={d.classLevel} onChange={set('classLevel')} error={e.classLevel} maxLength={40} hint="For example Class 11, or 2nd year." />}
              <RadioField name="group" label="Group" required value={d.group} onChange={set('group')} options={GROUPS} error={e.group} />
            </fieldset>
          )}

          {step === 2 && (
            <fieldset className="crdr__grid"><legend className="h3">C. Experience &amp; Motivation</legend>
              <RadioField name="hasVolunteered" label={CRDR_QUESTIONS.volunteer} required value={d.hasVolunteered} onChange={set('hasVolunteered')} options={YES_NO} error={e.hasVolunteered} />
              <TextArea name="experienceDescription" label={CRDR_QUESTIONS.volunteerDescribe} optional value={d.experienceDescription} onChange={set('experienceDescription')} maxChars={1000} error={e.experienceDescription} />
              <RadioField name="hasEventExperience" label={CRDR_QUESTIONS.events} required value={d.hasEventExperience} onChange={set('hasEventExperience')} options={YES_NO} error={e.hasEventExperience} />
              <RadioField name="reachBand" label={CRDR_QUESTIONS.reach} required value={d.reachBand} onChange={set('reachBand')} options={REACH_OPTIONS} error={e.reachBand} />
              <TextArea name="promotionPlan" label={CRDR_QUESTIONS.promote} required value={d.promotionPlan} onChange={set('promotionPlan')} maxChars={1500} minChars={30} error={e.promotionPlan} />
              <TextArea name="motivation" label={CRDR_QUESTIONS.why} required value={d.motivation} onChange={set('motivation')} maxChars={1500} words={{ min: 100, max: 150 }} rows={7} error={e.motivation} />
              {isDr && <TextArea name="drParticipationPlan" label={CRDR_QUESTIONS.drPlan} required value={d.drParticipationPlan} onChange={set('drParticipationPlan')} maxChars={1500} error={e.drParticipationPlan} />}
            </fieldset>
          )}

          {step === 3 && (
            <fieldset className="crdr__grid"><legend className="h3">D. Commitment &amp; Confirmation</legend>
              {CRDR_CONSENTS.map(([name, text]) => <CheckField key={name} name={name} label={text} checked={d[name]} onChange={set(name)} error={e[name]} />)}
            </fieldset>
          )}

          <StepActions index={step} count={STEPS.length} busy={busy || uploading} onBack={() => { setErrors({}); setStep(step - 1) }} onNext={next} submitLabel="Submit Application" />
          {uploading && <p className="muted" role="status">Wait for the photo upload to finish.</p>}
        </>
      )}
    </form>
  )
}

