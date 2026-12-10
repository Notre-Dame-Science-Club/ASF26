import { useEffect, useRef } from 'react'
import { fieldId } from '../../lib/formErrors.js'

/*
  List of everything wrong with the form, with a link to each field.
    errors    { fieldName: message }  (from the form's validation or errorsFromApi)
    labels    optional { fieldName: 'Field label' } to name each link
    focusKey  change this number after a failed submit: the summary takes focus and is announced
*/
export default function ErrorSummary({ errors, labels = {}, focusKey = 0, title = 'Please fix these before you continue' }) {
  const box = useRef(null)
  const items = Object.entries(errors || {}).filter(([, m]) => m)
  useEffect(() => { if (focusKey && items.length) box.current?.focus() }, [focusKey])
  if (!items.length) return null

  function jump(e, name) {
    const el = document.getElementById(fieldId(name))
    if (!el) return
    e.preventDefault()
    el.scrollIntoView({ block: 'center' })
    // A radio group is a fieldset: focus its first input.
    ;(el.matches('fieldset') ? el.querySelector('input') : el)?.focus()
  }

  return (
    <div className="esum" role="alert" tabIndex={-1} ref={box}>
      <p className="esum__t">{title}</p>
      <ul>
        {items.map(([name, msg]) => (
          <li key={name}><a href={`#${fieldId(name)}`} onClick={(e) => jump(e, name)}>{labels[name] ? `${labels[name]}: ` : ''}{msg}</a></li>
        ))}
      </ul>
    </div>
  )
}
