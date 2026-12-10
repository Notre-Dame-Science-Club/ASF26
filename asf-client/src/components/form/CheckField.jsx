import { fieldId } from '../../lib/formErrors.js'

/* One checkbox with its sentence as the label. `label` may be text or elements (a link, for example). */
export default function CheckField({ name, label, error, checked, onChange, disabled, className = '' }) {
  const id = fieldId(name)
  const errId = error ? `${id}-err` : undefined
  return (
    <div className={`fld${error ? ' has-error' : ''} ${className}`.trim()}>
      <label className="fld__check" htmlFor={id}>
        <input id={id} name={name} type="checkbox" checked={Boolean(checked)} disabled={disabled} aria-describedby={errId} aria-invalid={error ? true : undefined} onChange={(e) => onChange?.(e.target.checked, e)} />
        <span>{label}</span>
      </label>
      {error && <p className="fld__err" id={errId}>{error}</p>}
    </div>
  )
}
