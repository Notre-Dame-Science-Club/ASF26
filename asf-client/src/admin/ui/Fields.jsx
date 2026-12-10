import { useId } from 'react'
import { nowDhakaInput } from '../lib/dhakaTime.js'

/* Labelled inputs for admin forms. Errors are linked to the field and announced. */
function Wrap({ id, label, hint, error, children }) {
  return (
    <div className={`adm-field${error ? ' has-err' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && <p id={`${id}-hint`} className="adm-field__hint muted">{hint}</p>}
      {error && <p id={`${id}-err`} className="err adm-field__err" role="alert">{error}</p>}
    </div>
  )
}

const describe = (id, hint, error) => [hint ? `${id}-hint` : '', error ? `${id}-err` : ''].filter(Boolean).join(' ') || undefined

export function TextField({ label, value, onChange, hint, error, type = 'text', maxLength, disabled, placeholder, autoComplete, min, max, inputMode }) {
  const id = useId()
  return (
    <Wrap id={id} label={label} hint={hint} error={error}>
      <input id={id} type={type} value={value} maxLength={maxLength} disabled={disabled} placeholder={placeholder} autoComplete={autoComplete} min={min} max={max} inputMode={inputMode}
        aria-invalid={error ? 'true' : undefined} aria-describedby={describe(id, hint, error)} onChange={(e) => onChange(e.target.value)} />
    </Wrap>
  )
}

/* Date and time in Bangladesh time. `value` and onChange use the "YYYY-MM-DDTHH:mm" form (see dhakaTime.js). */
export function DateTimeField({ label, value, onChange, hint, error, disabled, min }) {
  const id = useId()
  const help = hint || 'Bangladesh time (UTC+6)'
  return (
    <Wrap id={id} label={label} hint={help} error={error}>
      <input id={id} type="datetime-local" value={value} disabled={disabled} min={min === 'now' ? nowDhakaInput() : min}
        aria-invalid={error ? 'true' : undefined} aria-describedby={describe(id, help, error)} onChange={(e) => onChange(e.target.value)} />
    </Wrap>
  )
}

export function TextAreaField({ label, value, onChange, hint, error, maxLength, rows = 4, disabled, placeholder }) {
  const id = useId()
  return (
    <Wrap id={id} label={label} hint={hint} error={error}>
      <textarea id={id} rows={rows} value={value} maxLength={maxLength} disabled={disabled} placeholder={placeholder}
        aria-invalid={error ? 'true' : undefined} aria-describedby={describe(id, hint, error)} onChange={(e) => onChange(e.target.value)} />
    </Wrap>
  )
}

/* options: [[value, label], ...] */
export function SelectField({ label, value, onChange, options, hint, error, disabled }) {
  const id = useId()
  return (
    <Wrap id={id} label={label} hint={hint} error={error}>
      <select id={id} value={value} disabled={disabled} aria-invalid={error ? 'true' : undefined} aria-describedby={describe(id, hint, error)} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </Wrap>
  )
}

export function CheckField({ label, checked, onChange, hint, disabled }) {
  const id = useId()
  return (
    <div className="adm-field">
      <label className="adm-check" htmlFor={id}>
        <input id={id} type="checkbox" checked={checked} disabled={disabled} aria-describedby={hint ? `${id}-hint` : undefined} onChange={(e) => onChange(e.target.checked)} />
        <span>{label}</span>
      </label>
      {hint && <p id={`${id}-hint`} className="adm-field__hint muted">{hint}</p>}
    </div>
  )
}
