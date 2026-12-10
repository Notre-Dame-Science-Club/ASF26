import { useEffect, useRef, useState } from 'react'
import Field from './Field.jsx'
import { uploadImage, UPLOAD_LIMIT_MB } from '../../lib/upload.js'

/*
  Photo or logo picker that uploads straight away (src/lib/upload.js: ticket, resize, Hostinger) and reports the URL.
    purpose       crdr_photo | club_logo | submission_file | admin_content (sets the size limit shown to the person)
    value         the stored URL ('' when empty)
    onChange      called with the new URL, or '' after Remove
    onBusyChange  called with true while an upload runs, so the form can disable Submit
    uploader      override for tests and demos, same signature as uploadImage(file, purpose, { onProgress })
  The preview is the picked file itself, so nothing is downloaded again. Only the URL is kept by the form.
*/
export default function ImageField({ name, label, hint, error, required, optional, purpose, value, onChange, onBusyChange, disabled, uploader = uploadImage, previewAlt = 'Preview of the chosen image', className }) {
  const input = useRef(null)
  const alive = useRef(true)
  const [local, setLocal] = useState('')      // object URL of the file just picked
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [problem, setProblem] = useState('')
  const limit = UPLOAD_LIMIT_MB[purpose]

  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  useEffect(() => () => { if (local) URL.revokeObjectURL(local) }, [local])
  useEffect(() => { onBusyChange?.(busy) }, [busy])

  async function pick(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setProblem(''); setProgress(0); setBusy(true)
    const url = URL.createObjectURL(file)
    try {
      const stored = await uploader(file, purpose, { onProgress: (p) => alive.current && setProgress(p) })
      if (!alive.current) return
      setLocal(url)
      onChange?.(stored)
    } catch (x) {
      URL.revokeObjectURL(url)
      if (alive.current) setProblem(x.message || 'Upload failed. Try again.')
    } finally { if (alive.current) setBusy(false) }
  }

  function remove() { setLocal(''); setProblem(''); onChange?.('') }

  const shown = local || value
  const note = [hint, `JPG, PNG or WebP, up to ${limit} MB.`].filter(Boolean).join(' ')
  return (
    <Field name={name} label={label} hint={note} error={problem || error} required={required} optional={optional} className={`imgfld ${className || ''}`}>
      {(c) => (
        <div className="imgfld__box">
          <div className={`imgfld__pic${shown ? '' : ' is-empty'}`}>
            {shown ? <img src={shown} alt={previewAlt} /> : <span aria-hidden="true">No image</span>}
          </div>
          <div className="imgfld__side">
            <input ref={input} type="file" hidden tabIndex={-1} accept="image/jpeg,image/png,image/webp" onChange={pick} />
            <div className="row imgfld__btns">
              <button type="button" id={c.id} aria-describedby={c['aria-describedby']} aria-invalid={c['aria-invalid']} className="btn btn--ghost btn--sm" disabled={disabled || busy} onClick={() => input.current?.click()}>
                {busy ? 'Uploading' : shown ? 'Replace image' : 'Choose image'}
              </button>
              {shown && !busy && <button type="button" className="btn btn--ghost btn--sm" disabled={disabled} onClick={remove}>Remove</button>}
            </div>
            {busy && (
              <p className="imgfld__prog" role="status">
                <progress max="1" value={progress} aria-label="Upload progress" /> {Math.round(progress * 100)}%
              </p>
            )}
          </div>
        </div>
      )}
    </Field>
  )
}
