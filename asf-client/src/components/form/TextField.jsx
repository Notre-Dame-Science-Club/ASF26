import Field from './Field.jsx'

/* One-line input. onChange receives the new text (not the event). */
export default function TextField({ name, label, hint, error, required, optional, value, onChange, type = 'text', className, onBlur, ...rest }) {
  return (
    <Field name={name} label={label} hint={hint} error={error} required={required} optional={optional} className={className}>
      {(c) => <input {...c} {...rest} type={type} value={value ?? ''} onChange={(e) => onChange?.(e.target.value, e)} onBlur={onBlur} />}
    </Field>
  )
}
