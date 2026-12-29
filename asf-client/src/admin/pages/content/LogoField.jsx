import { useEffect, useId, useRef, useState } from 'react'
import { uploadImage } from '../../../lib/upload.js'

/*
  Square image upload, used for segment logos and event pictures (purpose admin_content, up to 5 MB, shrunk in the browser).
  Empty = dashed placeholder. Only the URL is stored. Remove clears it.
*/
export default function LogoField({ value, onChange, label = 'Logo', noun = 'logo', disabled }) {
  const id = useId()
  const input = useRef(null)
  const [busy, setBusy] = useState(false)
  const [pct, setPct] = useState(0)
  const [error, setError] = useState('')
  const [broken, setBroken] = useState(false)
  useEffect(() => { setBroken(false) }, [value])

  async function pick(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError(''); setBusy(true); setPct(0)
    try {
      const url = await uploadImage(file, 'admin_content', { onProgress: (p) => setPct(Math.round(p * 100)) })
      onChange(url)
    } catch (x) { setError(x.message || 'Upload failed') }
    setBusy(false)
  }

  return (
    <div className="adm-field">
      <label htmlFor={id}>{label}</label>
      <div className="cnt-logo">
        <div className={`cnt-logo__box${value && !broken ? '' : ' is-empty'}`}>
          {value && !broken ? <img src={value} alt={`Current ${noun}`} onError={() => setBroken(true)} /> : <span>{value ? 'Does not load' : `No ${noun} yet`}</span>}
        </div>
        <div className="cnt-logo__side">
          <input ref={input} id={id} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={disabled || busy} onChange={pick} />
          <div className="adm-actions">
            <button type="button" className="btn btn--ghost btn--sm" disabled={disabled || busy} onClick={() => input.current?.click()}>{value ? `Replace ${noun}` : `Upload ${noun}`}</button>
            {value && <button type="button" className="btn btn--ghost btn--sm" disabled={disabled || busy} onClick={() => onChange('')}>Remove</button>}
          </div>
          <p className="adm-field__hint muted">Square image, JPG, PNG or WebP, up to 5 MB. Shrunk to at most 2000 px.</p>
          {value && broken && <p className="err" role="alert">The file is saved at this address but the browser cannot open it: <a href={value} target="_blank" rel="noreferrer">{value}</a></p>}
          {busy && <p role="status" className="muted">Uploading {pct}%</p>}
          {error && <p className="err" role="alert">{error}</p>}
        </div>
      </div>
    </div>
  )
}
