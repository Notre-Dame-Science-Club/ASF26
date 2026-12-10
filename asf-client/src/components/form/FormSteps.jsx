/*
  Step indicator for a multi-section form, plus the Back / Next / Submit row.
    steps    [{ key, label }]
    current  index of the open step
    onGo     optional: lets the person jump back to an earlier step (never forward: Next validates first)
  Screen readers hear "Step 2 of 4: Academic". Earlier steps are buttons only when onGo is given.
*/
export function FormSteps({ steps, current, onGo, label = 'Form steps' }) {
  return (
    <nav aria-label={label} className="fsteps">
      <p className="fsteps__now">Step {current + 1} of {steps.length}: <b>{steps[current]?.label}</b></p>
      <ol className="stepper">
        {steps.map((s, i) => {
          const state = i === current ? 'on' : i < current ? 'done' : ''
          const inner = <><span aria-hidden="true">{i < current ? '\u2713' : i + 1}</span><em>{s.label}</em></>
          return (
            <li key={s.key} className={state} aria-current={i === current ? 'step' : undefined}>
              {onGo && i < current
                ? <button type="button" className="fsteps__go" onClick={() => onGo(i)}>{inner}</button>
                : inner}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

/* Back / Next, or Back / Submit on the last step. Pass onNext to validate the open step; onBack is hidden on step 1. */
export function StepActions({ index, count, onBack, onNext, busy, submitLabel = 'Submit', nextLabel = 'Next' }) {
  const last = index === count - 1
  return (
    <div className="row fsteps__actions">
      {index > 0 && <button type="button" className="btn btn--ghost" onClick={onBack} disabled={busy}>Back</button>}
      {last
        ? <button type="submit" className="btn" disabled={busy}>{busy ? 'Sending' : submitLabel}</button>
        : <button type="button" className="btn" onClick={onNext} disabled={busy}>{nextLabel}</button>}
    </div>
  )
}

export default FormSteps
