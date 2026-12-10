import { useEffect, useMemo, useState } from 'react'
import { useAdmin } from '../AdminContext.jsx'
import useAdminApi from '../lib/useAdminApi.js'
import useAdminSettings from '../lib/useAdminSettings.js'
import { buildSettingsPatch } from '../lib/adminSettings.js'
import { useAdminTitle } from '../layout/useAdminPageChrome.js'
import { dhakaInputToIso, isoToDhakaInput } from '../lib/dhakaTime.js'
import { previewPortalState } from '../lib/portalState.js'
import { getPhase, split } from '../../lib/festTimer.js'
import useNow from '../../lib/useNow.js'
import { DateTimeField, TextField } from '../ui/Fields.jsx'
import { useToast } from '../ui/Toast.jsx'
import GeneralFeeCard from './GeneralFeeCard.jsx'
import CertificateCard from './CertificateCard.jsx'

const EMPTY = {
  fest: { startAt: '', endAt: '', venue: '', datesText: '' },
  contact: { email: '', phone: '', whatsapp: '' },
  socials: { facebook: '', instagram: '', youtube: '', linkedin: '' },
  selection: { crdr: '0', club: '0' },
}

const toForm = (s) => ({
  fest: { startAt: isoToDhakaInput(s.fest.startAt), endAt: isoToDhakaInput(s.fest.endAt), venue: s.fest.venue, datesText: s.fest.datesText },
  contact: { ...s.contact },
  socials: { ...s.socials },
  selection: { crdr: String(s.selection.crdr), club: String(s.selection.club) },
})

const isHttp = (v) => { try { const u = new URL(v); return u.protocol === 'http:' || u.protocol === 'https:' } catch { return false } }

function validate(f) {
  const e = {}
  const start = dhakaInputToIso(f.fest.startAt)
  const end = dhakaInputToIso(f.fest.endAt)
  if (!start) e.startAt = 'Pick the first day and start time.'
  if (!end) e.endAt = 'Pick the end of the last day.'
  if (start && end && Date.parse(end) <= Date.parse(start)) e.endAt = 'The festival must end after it starts.'
  if (f.fest.venue.length > 120) e.venue = 'Keep the venue under 120 characters.'
  if (f.fest.datesText.length > 80) e.datesText = 'Keep the dates text under 80 characters.'
  if (f.contact.email && !/^\S+@\S+\.\S+$/.test(f.contact.email)) e.email = 'Enter a valid email address.'
  if (f.contact.phone.length > 30) e.phone = 'Keep the phone number under 30 characters.'
  if (f.contact.whatsapp.length > 30) e.whatsapp = 'Keep the WhatsApp number under 30 characters.'
  ;['crdr', 'club'].forEach((k) => { if (!/^\d{1,5}$/.test(f.selection[k].trim()) || Number(f.selection[k]) > 10000) e[`sel_${k}`] = 'Enter a whole number from 0 to 10000.' })
  Object.entries(f.socials).forEach(([k, v]) => { if (v && !isHttp(v)) e[k] = 'Enter a full link starting with https://' })
  return e
}

function Preview({ form, participant }) {
  const now = useNow(1000)
  const startIso = dhakaInputToIso(form.fest.startAt)
  const endIso = dhakaInputToIso(form.fest.endAt)
  const state = previewPortalState(participant, now)
  const phase = getPhase(now, {
    opens: participant.opensAt || '', closes: participant.closesAt || '',
    festStart: startIso || '', festEnd: endIso || '', paused: false,
  })
  const t = phase.target ? split(phase.target - now) : null
  return (
    <section className="adm-card" aria-labelledby="prev-h">
      <h2 id="prev-h" className="adm-h2">Home page countdown preview</h2>
      <p className="muted">What the home page countdown shows right now, using the dates in this form and the Participant portal times from the Portals screen.</p>
      <p className="adm-preview__t">Phase: {phase.key}</p>
      <p className="adm-prev__label">{phase.label}</p>
      {t && (
        <p className="adm-prev__clock" aria-label={`${t.days} days, ${t.hours} hours, ${t.minutes} minutes`}>
          <b>{t.days}</b> d <b>{t.hours}</b> h <b>{t.minutes}</b> m <b>{t.seconds}</b> s
        </p>
      )}
      <p className="muted">{phase.caption}</p>
      {state === 'open' && !participant.closesAt && <p className="muted">The Participant portal is open with no end date, so the countdown runs to the festival.</p>}
    </section>
  )
}

export default function Settings() {
  useAdminTitle('Settings')
  const admin = useAdmin()
  const api = useAdminApi()
  const toast = useToast()
  const { settings, error, loading, reload } = useAdminSettings()
  const [form, setForm] = useState(EMPTY)
  const [initial, setInitial] = useState(null)
  const [busy, setBusy] = useState(false)
  const [saveErr, setSaveErr] = useState('')
  const [tried, setTried] = useState(false)

  useEffect(() => { if (settings) { const f = toForm(settings); setForm(f); setInitial(f); setTried(false) } }, [settings])

  const errors = useMemo(() => validate(form), [form])
  const dirty = initial && JSON.stringify(form) !== JSON.stringify(initial)
  const can = admin.isSuper
  const show = (k) => (tried ? errors[k] : undefined)

  const set = (group, key) => (v) => setForm((f) => ({ ...f, [group]: { ...f[group], [key]: v } }))

  async function save(e) {
    e.preventDefault()
    setTried(true); setSaveErr('')
    if (Object.keys(errors).length) return
    setBusy(true)
    try {
      await api.patch('/api/admin/settings', buildSettingsPatch({
        fest: { ...form.fest, startAt: dhakaInputToIso(form.fest.startAt), endAt: dhakaInputToIso(form.fest.endAt) },
        contact: form.contact, socials: form.socials,
        selection: { crdr: form.selection.crdr.trim(), club: form.selection.club.trim() },
      }))
      toast.success('Settings saved.')
      await reload()
    } catch (x) {
      const list = Array.isArray(x.errors) ? x.errors.map((i) => i.message).filter(Boolean).join(' ') : ''
      setSaveErr(list ? `${x.message} ${list}` : x.message)
    } finally { setBusy(false) }
  }

  return (
    <>
      <header className="adm-head">
        <h1 className="adm-h1">Settings</h1>
        <p className="muted">Festival dates, venue, contact details and social links. Public pages pick up changes within a minute.</p>
      </header>

      {!can && <p className="adm-alert" role="note">You can look at the settings but only a super admin can change them.</p>}
      {error && <div className="adm-alert adm-alert--err" role="alert"><span>{error}</span><button type="button" className="btn btn--ghost btn--sm" onClick={reload}>Try again</button></div>}
      {loading && !settings && <p className="muted" role="status">Loading</p>}

      {settings && (
        <div className="adm-cols">
          <form className="adm-stack" onSubmit={save} noValidate>
            {tried && Object.keys(errors).length > 0 && <p className="err" role="alert">Please fix the {Object.keys(errors).length} highlighted field(s).</p>}

            <section className="adm-card" aria-labelledby="s-fest">
              <h2 id="s-fest" className="adm-h2">Festival</h2>
              <div className="adm-grid2">
                <DateTimeField label="Festival starts" value={form.fest.startAt} onChange={set('fest', 'startAt')} disabled={!can} error={show('startAt')} />
                <DateTimeField label="Festival ends" value={form.fest.endAt} onChange={set('fest', 'endAt')} disabled={!can} error={show('endAt')} />
              </div>
              <TextField label="Venue" value={form.fest.venue} onChange={set('fest', 'venue')} disabled={!can} error={show('venue')} maxLength={120} />
              <TextField label="Dates text" value={form.fest.datesText} onChange={set('fest', 'datesText')} disabled={!can} error={show('datesText')} maxLength={80} hint="How the dates are written on the site, for example 18, 19 and 20 March 2027." />
            </section>

            <section className="adm-card" aria-labelledby="s-contact">
              <h2 id="s-contact" className="adm-h2">Contact</h2>
              <div className="adm-grid2">
                <TextField label="Email" type="email" value={form.contact.email} onChange={set('contact', 'email')} disabled={!can} error={show('email')} autoComplete="off" />
                <TextField label="Phone" value={form.contact.phone} onChange={set('contact', 'phone')} disabled={!can} error={show('phone')} autoComplete="off" />
              </div>
              <TextField label="WhatsApp" value={form.contact.whatsapp} onChange={set('contact', 'whatsapp')} disabled={!can} error={show('whatsapp')} maxLength={30} />
            </section>

            <section className="adm-card" aria-labelledby="s-social">
              <h2 id="s-social" className="adm-h2">Social links</h2>
              <div className="adm-grid2">
                <TextField label="Facebook" value={form.socials.facebook} onChange={set('socials', 'facebook')} disabled={!can} error={show('facebook')} placeholder="https://" />
                <TextField label="Instagram" value={form.socials.instagram} onChange={set('socials', 'instagram')} disabled={!can} error={show('instagram')} placeholder="https://" />
                <TextField label="YouTube" value={form.socials.youtube} onChange={set('socials', 'youtube')} disabled={!can} error={show('youtube')} placeholder="https://" />
                <TextField label="LinkedIn" value={form.socials.linkedin} onChange={set('socials', 'linkedin')} disabled={!can} error={show('linkedin')} placeholder="https://" />
              </div>
            </section>

            <section className="adm-card" aria-labelledby="s-sel">
              <h2 id="s-sel" className="adm-h2">Selection targets</h2>
              <p className="muted">How many applicants the club plans to approve. The review screens show "Approved: X of target" and a soft warning above it (it never blocks). 0 means no target.</p>
              <div className="adm-grid2">
                <TextField label="CR & DR target" type="number" min={0} max={10000} value={form.selection.crdr} onChange={set('selection', 'crdr')} disabled={!can} error={show('sel_crdr')} hint="For example 100." />
                <TextField label="Club Partner target" type="number" min={0} max={10000} value={form.selection.club} onChange={set('selection', 'club')} disabled={!can} error={show('sel_club')} />
              </div>
            </section>

            {saveErr && <p className="err" role="alert">{saveErr}</p>}
            {can && (
              <div className="adm-savebar">
                <button type="submit" className="btn" disabled={busy || !dirty}>{busy ? 'Saving' : 'Save settings'}</button>
                <button type="button" className="btn btn--ghost" disabled={busy || !dirty} onClick={() => { setForm(initial); setTried(false); setSaveErr('') }}>Discard changes</button>
                {!dirty && <span className="muted">No changes</span>}
              </div>
            )}
          </form>

          <aside className="adm-stack">
            <Preview form={form} participant={settings.portals.participant} />
            <GeneralFeeCard value={settings.generalFee} canSave={admin.isSuper} onSaved={reload} />
            <CertificateCard certificate={settings.certificate} canSave={admin.isSuper} canPreview={admin.canEdit} onSaved={reload} />
          </aside>
        </div>
      )}
    </>
  )
}
