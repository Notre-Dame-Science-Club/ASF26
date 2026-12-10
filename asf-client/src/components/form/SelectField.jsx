import Field from './Field.jsx'

/* options: ['Science', ...] or [{ value, label }]. onChange receives the chosen value. */
export default function SelectField({ name, label, hint, error, required, optional, value, onChange, options = [], placeholder = 'Choose', disabled, className, onBlur }) {
  return (
    <Field name={name} label={label} hint={hint} error={error} required={required} optional={optional} className={className}>
      {(c) => (
        <select {...c} value={value ?? ''} disabled={disabled} onChange={(e) => onChange?.(e.target.value, e)} onBlur={onBlur}>
          <option value="">{placeholder}</option>
          {options.map((o) => {
            const v = typeof o === 'string' ? o : o.value
            const l = typeof o === 'string' ? o : o.label
            return <option key={v} value={v}>{l}</option>
          })}
        </select>
      )}
    </Field>
  )
}
