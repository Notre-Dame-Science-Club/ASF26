import { fieldId } from '../../lib/formErrors.js'

/*
  Label, hint, control and error message for one field.
  `children` is a function that receives the props the control must spread:
    <Field name="phone" label="Phone" error={errors.phone}>{(c) => <input {...c} />}</Field>
  The control gets id, aria-describedby (hint and error), aria-invalid and aria-required.
  Required fields get a visible *, optional ones the words "(optional)". The kit never uses the
  browser's own `required` popup: forms are validated by the form code and announced by ErrorSummary.
*/
export default function Field({ name, label, hint, error, required, optional, className = '', children }) {
  const id = fieldId(name)
  const hintId = hint ? `${id}-hint` : undefined
  const errId = error ? `${id}-err` : undefined
  const control = {
    id,
    name,
    'aria-describedby': [hintId, errId].filter(Boolean).join(' ') || undefined,
    'aria-invalid': error ? true : undefined,
    'aria-required': required ? true : undefined,
    className: `fld__control${error ? ' is-bad' : ''}`,
  }
  return (
    <div className={`fld${error ? ' has-error' : ''} ${className}`.trim()}>
      <label className="fld__label" htmlFor={id}>
        {label}
        {required && <span className="fld__req" aria-hidden="true"> *</span>}
        {optional && <span className="fld__opt"> (optional)</span>}
      </label>
      {hint && <p className="fld__hint" id={hintId}>{hint}</p>}
      {children(control)}
      {error && <p className="fld__err" id={errId}>{error}</p>}
    </div>
  )
}
