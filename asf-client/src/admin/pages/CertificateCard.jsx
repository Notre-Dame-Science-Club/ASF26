import { useEffect, useState } from 'react'
import useAdminApi from '../lib/useAdminApi.js'
import { useToast } from '../ui/Toast.jsx'
import { TextField } from '../ui/Fields.jsx'
import { adminDownload } from '../lib/adminApi.js'
import { uploadFile } from '../../lib/upload.js'

const inRange = (v, lo, hi) => v.trim() !== '' && Number.isFinite(Number(v)) && Number(v) >= lo && Number(v) <= hi
const toForm = (c) => ({ templateUrl: c.templateUrl, nameX: String(c.nameX), nameY: String(c.nameY), fontSize: String(c.fontSize), color: c.color, idX: String(c.idX), idY: String(c.idY) })

/* Settings: the online certificate (plan 8.3). One template (JPG or PDF), name and ID positions in percent of the page. */
export default function CertificateCard({ certificate, canSave, canPreview, onSaved }) {
  const api = useAdminApi()
  const toast = useToast()
  const [f, setF] = useState(toForm(certificate))
  const [sample, setSample] = useState('Sample Name')
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [progress, setProgress] = useState(null)
  useEffect(() => { setF(toForm(certificate)) }, [certificate])
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }))
  const dirty = JSON.stringify(f) !== JSON.stringify(toForm(certificate))

  const errors = {
    nameX: !inRange(f.nameX, 0, 100) && 'Enter 0 to 100.', nameY: !inRange(f.nameY, 0, 100) && 'Enter 0 to 100.',
    idX: !inRange(f.idX, 0, 100) && 'Enter 0 to 100.', idY: !inRange(f.idY, 0, 100) && 'Enter 0 to 100.',
    fontSize: !inRange(f.fontSize, 8, 200) && 'Enter 8 to 200.',
    color: !/^#[0-9a-fA-F]{6}$/.test(f.color) && 'Use a colour like #1a1a1a.',
  }
  const invalid = Object.values(errors).some(Boolean)

  async function pick(e) {
    const file = e.target.files?.[0]; e.target.value = ''
    if (!file) return
    setErr(''); setBusy('upload'); setProgress(0)
    try {
      if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type)) throw new Error('Choose a JPG, PNG or PDF file.')
      // Images become JPG in the browser (pdf-lib cannot embed WebP). A PDF is used as it is.
      const url = await uploadFile(file, 'admin_content', { format: 'jpeg', onProgress: setProgress })
      setF((x) => ({ ...x, templateUrl: url }))
      toast.info('Template uploaded. Press Save certificate settings to use it.')
    } catch (x) { setErr(x.message) }
    setBusy(''); setProgress(null)
  }

  async function save(e) {
    e.preventDefault()
    if (invalid) return
    setBusy('save'); setErr('')
    try {
      await api.patch('/api/admin/settings', { certificate: {
        ...(f.templateUrl ? { templateUrl: f.templateUrl } : {}),
        nameX: Number(f.nameX), nameY: Number(f.nameY), fontSize: Number(f.fontSize), color: f.color, idX: Number(f.idX), idY: Number(f.idY),
      } })
      toast.success('Certificate settings saved.'); await onSaved?.()
    } catch (x) {
      const list = Array.isArray(x.errors) ? x.errors.map((i) => i.message).filter(Boolean).join(' ') : ''
      setErr(list ? `${x.message} ${list}` : x.message)
    }
    setBusy('')
  }

  async function preview() {
    setBusy('preview'); setErr('')
    try { await adminDownload('/api/admin/certificate/preview.pdf', { name: sample }, 'certificate-preview.pdf') } catch (x) { setErr(x.message) }
    setBusy('')
  }

  return (
    <section className="adm-card" aria-labelledby="s-cert">
      <h2 id="s-cert" className="adm-h2">Certificate</h2>
      <p className="muted">Promoters flagged by an admin download a PDF with their name drawn on this template. Nothing is stored per person. Positions are percent of the page (name X is the centre, Y is the baseline from the top).</p>
      <form className="adm-stack" onSubmit={save} noValidate>
        <div className="adm-field">
          <label htmlFor="cert-file">Template (JPG, PNG or PDF, up to 5 MB)</label>
          <input id="cert-file" type="file" accept="image/jpeg,image/png,application/pdf" disabled={!canSave || busy === 'upload'} onChange={pick} />
          {progress !== null && <p className="muted" role="status">Uploading {Math.round(progress * 100)}%</p>}
          <p className="muted" style={{ overflowWrap: 'anywhere' }}>{f.templateUrl ? <>Current template: <a href={f.templateUrl} target="_blank" rel="noopener noreferrer">open</a></> : 'No template yet. Promoters cannot download a certificate until one is saved.'}</p>
        </div>
        <div className="adm-grid2">
          <TextField label="Name X (%)" type="number" min={0} max={100} value={f.nameX} onChange={set('nameX')} disabled={!canSave} error={errors.nameX || undefined} />
          <TextField label="Name Y (%)" type="number" min={0} max={100} value={f.nameY} onChange={set('nameY')} disabled={!canSave} error={errors.nameY || undefined} />
          <TextField label="Font size (pt)" type="number" min={8} max={200} value={f.fontSize} onChange={set('fontSize')} disabled={!canSave} error={errors.fontSize || undefined} hint="On an 842 pt wide page; it scales with the page." />
          <TextField label="Name colour" value={f.color} onChange={set('color')} disabled={!canSave} error={errors.color || undefined} placeholder="#000000" />
          <TextField label="Certificate ID X (%)" type="number" min={0} max={100} value={f.idX} onChange={set('idX')} disabled={!canSave} error={errors.idX || undefined} />
          <TextField label="Certificate ID Y (%)" type="number" min={0} max={100} value={f.idY} onChange={set('idY')} disabled={!canSave} error={errors.idY || undefined} />
        </div>
        {err && <p className="err" role="alert">{err}</p>}
        <div className="adm-savebar">
          {canSave && <button className="btn btn--sm" disabled={busy !== '' || invalid || !dirty}>{busy === 'save' ? 'Saving' : 'Save certificate settings'}</button>}
        </div>
      </form>
      {canPreview && (
        <div className="adm-stack">
          <TextField label="Preview name" value={sample} onChange={setSample} maxLength={80} hint="Save first, then preview: the PDF uses the saved template and positions. Latin letters only." />
          <div><button type="button" className="btn btn--ghost btn--sm" disabled={busy !== '' || !certificate.templateUrl || !sample.trim()} onClick={preview}>{busy === 'preview' ? 'Preparing' : 'Download preview PDF'}</button></div>
        </div>
      )}
    </section>
  )
}
