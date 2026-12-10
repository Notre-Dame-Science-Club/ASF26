import { fieldId } from '../../lib/formErrors.js'

/* A group of choices shown as the site's chips (Yes / No, position, ...). Native radios, so arrow keys work. */
export default function RadioField({ name, label, hint, error, required, optional, value, onChange, options = [], className = '' }) {
  const id = fieldId(name)
  const hintId = hint ? `${id}-hint` : undefined
  const errId = error ? `${id}-err` : undefined
  return (
    <fieldset className={`fld fld--group${error ? ' has-error' : ''} ${className}`.trim()} id={id} aria-describedby={[hintId, errId].filter(Boolean).join(' ') || undefined} aria-invalid={error ? true : undefined} aria-required={required ? true : undefined}>
      <legend className="fld__label">
        {label}
        {required && <span className="fld__req" aria-hidden="true"> *</span>}
        {optional && <span className="fld__opt"> (optional)</span>}
      </legend>
      {hint && <p className="fld__hint" id={hintId}>{hint}</p>}
      <div className="chips">
        {options.map((o) => {
          const v = typeof o === 'string' ? o : o.value
          const l = typeof o === 'string' ? o : o.label
          return (
            <label key={v} className={`chip${value === v ? ' on' : ''}`}>
              <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange?.(v)} />
              {l}
            </label>
          )
        })}
      </div>
      {error && <p className="fld__err" id={errId}>{error}</p>}
    </fieldset>
  )
}
