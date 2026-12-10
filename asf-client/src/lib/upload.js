import { request } from './api.js'

const MB = 1024 * 1024
const IMAGES = ['image/jpeg', 'image/png', 'image/webp']
const LIMITS = { crdr_photo: 10, club_logo: 2, submission_file: 5, admin_content: 5 }
export const UPLOAD_LIMIT_MB = LIMITS
const MAX_PX = { crdr_photo: 1200, club_logo: 1200, submission_file: 2000, admin_content: 2000 }

async function shrink(file, max, format) {
  const img = await createImageBitmap(file)
  const scale = Math.min(1, max / Math.max(img.width, img.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.width * scale)
  canvas.height = Math.round(img.height * scale)
  const ctx = canvas.getContext('2d')
  // `format: 'jpeg'` (certificate template: pdf-lib cannot embed WebP). Transparent PNG parts become white.
  if (format === 'jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height) }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  const type = format === 'jpeg' || file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp'
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('Could not read this image'))), type, 0.85))
}

async function send(blob, purpose, onProgress) {
  const res = await request('/api/uploads/ticket', { method: 'POST', body: { purpose, mime: blob.type, size: blob.size } })
  const { endpoint, ticket } = res.data
  const form = new FormData()
  form.append('ticket', ticket)
  form.append('file', blob, 'upload')
  return new Promise((ok, fail) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', endpoint)
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total)
    xhr.onerror = () => fail(new Error('Upload failed. Check your connection.'))
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText)
        if (xhr.status === 200 && data.url) return ok(data.url)
        fail(new Error(data.error || 'Upload failed'))
      } catch { fail(new Error('Upload failed')) }
    }
    xhr.send(form)
  })
}

export async function uploadImage(file, purpose, { onProgress, format } = {}) {
  if (!IMAGES.includes(file.type)) throw new Error('Choose a JPG, PNG or WebP image')
  if (file.size > LIMITS[purpose] * MB) throw new Error(`The image must be ${LIMITS[purpose]} MB or smaller`)
  return send(await shrink(file, MAX_PX[purpose], format), purpose, onProgress)
}

export async function uploadFile(file, purpose, { onProgress, format } = {}) {
  if (file.type !== 'application/pdf') return uploadImage(file, purpose, { onProgress, format })
  const max = purpose === 'submission_file' ? 10 : 5
  if (file.size > max * MB) throw new Error(`The PDF must be ${max} MB or smaller`)
  return send(file, purpose, onProgress)
}
