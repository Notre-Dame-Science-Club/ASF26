import Field from './Field.jsx'
import { countWords } from '../../lib/formErrors.js'

/*
  Long text with a live counter.
    maxChars  hard limit, enforced with maxLength
    minChars  shown in the counter when the text is still too short
    words     { min, max } recommended word range, shown as a soft guide (never blocks)
  The counter is part of aria-describedby, so a screen reader hears it when the field gets focus.
*/
export default function TextArea({ name, label, hint, error, required, optional, value, onChange, rows = 5, maxChars, minChars, words, className, onBlur, ...rest }) {
  const text = value ?? ''
  const chars = text.length
  const w = countWords(text)
  let counter = ''
  if (words) counter = `${w} ${w === 1 ? 'word' : 'words'} (${words.min} to ${words.max} recommended)`
  else if (maxChars) counter = `${chars} / ${maxChars} characters`
  if (words && maxChars) counter += `, ${chars} / ${maxChars} characters`
  const short = minChars && chars > 0 && chars < minChars
  if (short) counter += `, at least ${minChars} characters`
  const soft = words && w > 0 && (w < words.min || w > words.max)
  const full = maxChars && chars >= maxChars
  return (
    <Field name={name} label={label} hint={hint} error={error} required={required} optional={optional} className={className}>
      {(c) => {
        const counterId = `${c.id}-count`
        return (
          <>
            <textarea {...c} {...rest} rows={rows} maxLength={maxChars} value={text} aria-describedby={`${c['aria-describedby'] || ''} ${counterId}`.trim()} onChange={(e) => onChange?.(e.target.value, e)} onBlur={onBlur} />
            <p id={counterId} className={`fld__count${short || soft || full ? ' is-warn' : ''}`}>{counter}</p>
          </>
        )
      }}
    </Field>
  )
}
