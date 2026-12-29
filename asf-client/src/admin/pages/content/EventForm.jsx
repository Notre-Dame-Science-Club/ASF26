import { TextField, TextAreaField, SelectField, CheckField, DateTimeField } from '../../ui/Fields.jsx'
import LogoField from './LogoField.jsx'
import { CATEGORY_PRESETS, toggleCategory, HUNT_PRESET } from './eventModel.js'

const YESNO_MODE = [['onsite', 'On-site'], ['online', 'Online']]

function Group({ title, hint, children }) {
  return (
    <fieldset className="cnt-group">
      <legend>{title}</legend>
      {hint && <p className="muted adm-note">{hint}</p>}
      <div className="adm-stack">{children}</div>
    </fieldset>
  )
}

/* The event editor body. `f` is the flat form state from eventModel.js, `set` merges a patch, `err` holds field errors. */
export default function EventForm({ f, set, err = {}, segments, isNew, readOnly, regTotal = 0 }) {
  const lock = readOnly
  const isGroup = f.kind === 'group'
  const isTrack = Boolean(f.groupName) && !isGroup
  const team = f.registrationType !== 'solo'
  const updStage = (i, patch) => set({ stages: f.stages.map((s, j) => (j === i ? { ...s, ...patch } : s)) })
  const updRound = (i, patch) => set({ rounds: f.rounds.map((r, j) => (j === i ? { ...r, ...patch } : r)) })
  const unknownCats = f.categories.filter((c) => !CATEGORY_PRESETS.some((p) => p.key === c.key))

  return (
    <div className="adm-stack">
      <Group title="Basics">
        <TextField label="Name" value={f.name} maxLength={120} error={err.name} disabled={lock} onChange={(v) => set({ name: v })} hint={isNew ? undefined : 'Registrations and the website follow the web address key, so renaming is safe.'} />
        <TextField label="Subtitle" value={f.subtitle} maxLength={120} disabled={lock} onChange={(v) => set({ subtitle: v })} hint='The part after the colon, for example "Documentary & Videography".' />
        <SelectField label="Segment" value={f.segmentId} error={err.segmentId} disabled={lock || isTrack} onChange={(v) => set({ segmentId: v })}
          options={[['', 'Choose a segment'], ...segments.map((s) => [s._id, s.name])]} hint={isTrack ? 'A track moves with its group event.' : undefined} />
        {isNew
          ? <TextField label="Web address key (optional)" value={f.slug} maxLength={80} disabled={lock} onChange={(v) => set({ slug: v })} hint="Lower-case letters, digits and dashes, for example sci-lens. It never changes later. Empty = made from the name." />
          : <TextField label="Web address key" value={f.slug} disabled onChange={() => {}} hint="Never changes. The event page is /events/<key>." />}
        {isNew && (
          <SelectField label="Type" value={f.kind} disabled={lock} onChange={(v) => set({ kind: v })} options={[['event', 'Event (people register for it)'], ['group', 'Group event (a page with several tracks)']]} />
        )}
        {!isNew && <p className="muted adm-note">Type: <b>{isGroup ? 'Group event (its tracks are registered separately)' : isTrack ? `Track of ${f.groupName}` : 'Event'}</b>{regTotal > 0 && !isGroup ? '. It has registrations, so its type is locked.' : ''}</p>}
        <div className="adm-grid2">
          <CheckField label="Show on the website" checked={f.isVisible} disabled={lock} onChange={(v) => set({ isVisible: v })} hint="Hidden events are removed from every public page." />
          <CheckField label="Registration allowed" checked={f.isActive} disabled={lock} onChange={(v) => set({ isActive: v })} hint="Switch off to stop new registrations but keep the page." />
        </div>
      </Group>

      <Group title="Event picture" hint="Shown on this event's own page. This is not the segment logo (that is set under Segments). Press Save after uploading.">
        <LogoField label="Picture" noun="picture" value={f.imageUrl} disabled={lock} onChange={(v) => set({ imageUrl: v })} />
      </Group>

      <Group title="Participation" hint={isGroup ? 'This is a group event: people register for its tracks, so these settings only matter on the tracks.' : undefined}>
        <div className="adm-grid2">
          <SelectField label="Registration" value={f.registrationMode} disabled={lock} onChange={(v) => set({ registrationMode: v })} options={[['web', 'On the website'], ['invite', 'By invitation only'], ['onspot', 'On the spot']]} />
          <SelectField label="Mode" value={f.mode} disabled={lock} onChange={(v) => set({ mode: v })} options={YESNO_MODE} />
          <SelectField label="Solo or team" value={f.registrationType} disabled={lock} onChange={(v) => set({ registrationType: v })} options={[['solo', 'Solo'], ['team', 'Team'], ['both', 'Solo or team']]} />
          {team && <SelectField label="Team members must be from" value={f.teamScope} disabled={lock} onChange={(v) => set({ teamScope: v })} options={[['institution', 'The same school or college'], ['none', 'Any institution']]} />}
        </div>
        {team && (
          <div className="adm-grid2">
            <TextField label="Smallest team" type="number" min="1" inputMode="numeric" value={f.teamMin} error={err.teamMin} disabled={lock} onChange={(v) => set({ teamMin: v })} hint="Use 1 for events with a maximum only (a team of one is allowed)." />
            <TextField label="Largest team" type="number" min="2" inputMode="numeric" value={f.teamMax} error={err.teamMax} disabled={lock} onChange={(v) => set({ teamMax: v })} />
          </div>
        )}
        {team && <CheckField label="Team members must be the same gender" checked={f.sameGender} disabled={lock} onChange={(v) => set({ sameGender: v })} />}
      </Group>

      <Group title="Categories" hint="Who may register. Tick none for an event open to every class (for example Old School Quiz). The server checks the class on every registration.">
        <div className="cnt-checks" role="group" aria-label="Categories">
          {CATEGORY_PRESETS.map((c) => (
            <label key={c.key} className="adm-check">
              <input type="checkbox" disabled={lock} checked={f.categories.some((x) => x.key === c.key)} onChange={() => set({ categories: toggleCategory(f.categories, c.key) })} />
              <span><b>{c.label}</b> {c.range}</span>
            </label>
          ))}
        </div>
        {unknownCats.length > 0 && <p className="muted adm-note">Other categories kept as they are: {unknownCats.map((c) => c.key).join(', ')}.</p>}
        {f.categories.length === 0 && <p className="muted adm-note">No class limit.</p>}
      </Group>

      <Group title="Details">
        <TextAreaField label="About" value={f.about} maxLength={3000} rows={6} disabled={lock} onChange={(v) => set({ about: v })} hint="Plain text. Blank lines are kept." />
        <TextAreaField label="Notice (highlighted box)" value={f.notice} maxLength={600} rows={2} disabled={lock} onChange={(v) => set({ notice: v })} />
        <div className="adm-grid2">
          <TextField label="Language" value={f.language} maxLength={80} disabled={lock} onChange={(v) => set({ language: v })} />
          <TextField label="Mode and rounds (one line)" value={f.roundsText} maxLength={200} disabled={lock} onChange={(v) => set({ roundsText: v })} hint="For example Offline (On-Site), single round." />
        </div>
        <TextAreaField label="Syllabus (one item per line)" value={f.syllabus} rows={4} disabled={lock} onChange={(v) => set({ syllabus: v })} />
        <TextAreaField label="What participants may bring" value={f.bring} maxLength={800} rows={2} disabled={lock} onChange={(v) => set({ bring: v })} />
        <TextAreaField label="What is provided" value={f.provided} maxLength={800} rows={2} disabled={lock} onChange={(v) => set({ provided: v })} />
        <TextAreaField label="What is prohibited" value={f.prohibited} maxLength={800} rows={2} disabled={lock} onChange={(v) => set({ prohibited: v })} />
        <TextAreaField label="Judging criteria" value={f.judging} maxLength={1200} rows={3} disabled={lock} onChange={(v) => set({ judging: v })} />
        <TextAreaField label="Materials policy" value={f.policy} maxLength={2000} rows={3} disabled={lock} onChange={(v) => set({ policy: v })} hint="Shown only where filled (Columna Pontis and Ovum Scutum)." />
        <TextField label="Short note (tracks and cards)" value={f.note} maxLength={300} disabled={lock} onChange={(v) => set({ note: v })} />
        <div className="adm-stack">
          <p className="adm-field__hint"><b>Rounds explained</b> (up to 6, for example Preliminary and Final)</p>
          {f.stages.map((s, i) => (
            <div key={i} className="cnt-repeat">
              <TextField label={`Round ${i + 1} name`} value={s.name} maxLength={80} disabled={lock} onChange={(v) => updStage(i, { name: v })} />
              <TextAreaField label="What happens" value={s.text} maxLength={600} rows={2} disabled={lock} onChange={(v) => updStage(i, { text: v })} />
              {!lock && <button type="button" className="btn btn--ghost btn--sm" onClick={() => set({ stages: f.stages.filter((_, j) => j !== i) })}>Remove round {i + 1}</button>}
            </div>
          ))}
          {!lock && f.stages.length < 6 && <button type="button" className="btn btn--ghost btn--sm" onClick={() => set({ stages: [...f.stages, { name: '', text: '' }] })}>Add a round description</button>}
        </div>
      </Group>

      <Group title="Rules">
        <TextAreaField label="Rules (one rule per line)" value={f.rules} rows={8} disabled={lock} onChange={(v) => set({ rules: v })}
          hint={team && f.teamScope === 'institution' ? 'Tip: the first line of a team event should be "All team members must be from the same school or college."' : undefined} />
      </Group>

      <Group title="Submission" hint="Online events only. Files are uploaded (images up to 5 MB, PDF up to 10 MB). Video is never uploaded: use links, and Google Drive links are accepted for video only.">
        <SelectField label="Submission kind" value={f.submissionKind} disabled={lock} onChange={(v) => set({ submissionKind: v })} options={[['none', 'None (nothing to submit)'], ['file', 'File upload (JPG, PNG, WebP or PDF)'], ['link', 'Link or links (video, website)']]} />
        {f.submissionKind !== 'none' && <>
          <TextAreaField label="How to submit (one paragraph per line)" value={f.submissionProcess} rows={3} disabled={lock} onChange={(v) => set({ submissionProcess: v })} />
          <TextField label="Submission deadline (text)" value={f.submissionDeadline} maxLength={120} disabled={lock} onChange={(v) => set({ submissionDeadline: v })} hint="For example To be announced." />
          {f.submissionKind === 'link' && <TextAreaField label="Link labels (one per line)" value={f.submissionLinks} rows={3} disabled={lock} onChange={(v) => set({ submissionLinks: v })} hint="For Webpage Design: Live URL, Repository, Video." />}
        </>}
        <div className="adm-stack">
          <p className="adm-field__hint"><b>Rounds</b> (optional, for example the Project Expo Online Divisional Round or the Hunt the Hidden Final)</p>
          {f.rounds.map((r, i) => (
            <div key={i} className="cnt-repeat">
              <div className="adm-grid2">
                <TextField label="Key (a-z, 0-9, dash)" value={r.key} maxLength={40} disabled={lock} onChange={(v) => updRound(i, { key: v })} />
                <TextField label="Label" value={r.label} maxLength={80} disabled={lock} onChange={(v) => updRound(i, { label: v })} />
                <SelectField label="Mode" value={r.mode} disabled={lock} onChange={(v) => updRound(i, { mode: v })} options={YESNO_MODE} />
                <CheckField label="Needs a submission" checked={r.requiresSubmission} disabled={lock} onChange={(v) => updRound(i, { requiresSubmission: v })} />
              </div>
              <TextField label="Who goes through" value={r.eligibility} maxLength={300} disabled={lock} onChange={(v) => updRound(i, { eligibility: v })} />
              {!lock && <button type="button" className="btn btn--ghost btn--sm" onClick={() => set({ rounds: f.rounds.filter((_, j) => j !== i) })}>Remove round {i + 1}</button>}
            </div>
          ))}
          {!lock && f.rounds.length < 5 && <button type="button" className="btn btn--ghost btn--sm" onClick={() => set({ rounds: [...f.rounds, { key: '', label: '', mode: 'onsite', requiresSubmission: false, eligibility: '' }] })}>Add a round</button>}
        </div>
      </Group>

      <Group title="Registration and fee">
        {!lock && (
          <div className="adm-actions">
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => set(HUNT_PRESET)}>Hunt the Hidden preset</button>
            <span className="muted adm-note">Team of exactly 2, 100 BDT per person, same gender, prize money.</span>
          </div>
        )}
        <div className="adm-grid2">
          <TextField label="Fee in BDT" type="number" min="0" inputMode="numeric" value={f.registrationFee} error={err.registrationFee} disabled={lock} onChange={(v) => set({ registrationFee: v })} hint="0 = free." />
          <SelectField label="Fee is charged" value={f.feeMode} disabled={lock} onChange={(v) => set({ feeMode: v })} options={[['per_registration', 'Per registration'], ['per_head', 'Per person (team pays fee x members)']]} />
          <TextField label="Capacity (optional)" type="number" min="1" inputMode="numeric" value={f.capacity} error={err.capacity} disabled={lock} onChange={(v) => set({ capacity: v })} hint="Empty = no limit." />
          <DateTimeField label="Registration opens (optional)" value={f.registrationStart} disabled={lock} onChange={(v) => set({ registrationStart: v })} />
          <DateTimeField label="Registration closes (optional)" value={f.registrationEnd} error={err.registrationEnd} disabled={lock} onChange={(v) => set({ registrationEnd: v })} />
        </div>
        <p className="muted adm-note">An event takes registrations only when the Participant portal is open AND this event is switched on AND inside its window.</p>
      </Group>

      <Group title="Pass" hint="How this event relates to the Full Pass (set in Passes and Payments).">
        <CheckField label="Gives a free Full Pass" checked={f.grantsFullPass} disabled={lock} onChange={(v) => set({ grantsFullPass: v })}
          hint="A CONFIRMED registration (leader and every teammate) makes the person Full. If the registration is rejected or cancelled they go back to Limited, unless they paid or were granted the pass. Changing this updates everyone already registered." />
        <CheckField label="Covered by the Full Pass (fee waived)" checked={f.coveredByFullPass} disabled={lock} onChange={(v) => set({ coveredByFullPass: v })}
          hint="People who hold a Full Pass when they register pay no fee for this event. Everyone else pays as usual. The amount charged is stored at registration and never recalculated." />
      </Group>

      <Group title="Prize">
        <div className="adm-grid2">
          <SelectField label="Prize" value={f.prizeType} disabled={lock} onChange={(v) => set({ prizeType: v })} options={[['crest', 'Crests'], ['money', 'Prize money']]} />
          <SelectField label="Places that get a prize" value={f.prizePlaces} disabled={lock} onChange={(v) => set({ prizePlaces: v })} options={[['1', '1st only'], ['2', '1st and 2nd'], ['3', '1st, 2nd and 3rd']]} />
          <TextField label="Podiums" type="number" min="1" max="20" inputMode="numeric" value={f.podiums} disabled={lock} onChange={(v) => set({ podiums: v })} hint="Categories or tracks that each have their own winners. Project Expo 3, Fr. Timm 5." />
        </div>
        {f.prizeType === 'money' && (
          <div className="adm-grid2">
            <TextField label="1st prize (BDT)" type="number" min="0" inputMode="numeric" value={f.pFirst} error={err.pFirst} disabled={lock} onChange={(v) => set({ pFirst: v })} />
            <TextField label="2nd prize (BDT)" type="number" min="0" inputMode="numeric" value={f.pSecond} error={err.pSecond} disabled={lock} onChange={(v) => set({ pSecond: v })} />
            <TextField label="3rd prize (BDT)" type="number" min="0" inputMode="numeric" value={f.pThird} error={err.pThird} disabled={lock} onChange={(v) => set({ pThird: v })} />
          </div>
        )}
        <p className="muted adm-note">Crests for this event: <b>{isGroup || f.prizeType === 'money' ? 0 : (Number(f.podiums) || 1) * (Number(f.prizePlaces) || 3)}</b> (one per winning team or winner, never per member).</p>
      </Group>
    </div>
  )
}
