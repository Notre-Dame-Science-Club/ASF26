import { auth } from '../../lib/firebase.js'

const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

export class AdminApiError extends Error {
  constructor(message, status, code, errors) {
    super(message)
    this.name = 'AdminApiError'
    this.status = status
    this.code = code
    this.errors = errors
  }
}

function buildUrl(path, query) {
  if (!query) return `${BASE}${path}`
  const qs = new URLSearchParams()
  Object.entries(query).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') qs.set(k, String(v)) })
  const s = qs.toString()
  return `${BASE}${path}${s ? `?${s}` : ''}`
}

async function send(path, { method = 'GET', body, query }, token) {
  const headers = { Authorization: `Bearer ${token}` }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  try {
    return await fetch(buildUrl(path, query), { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  } catch {
    throw new AdminApiError('Could not reach the server. Check your connection and try again.', 0, 'NETWORK')
  }
}

/*
  Calls an admin endpoint with the Firebase ID token. A 401 gets one retry with a freshly
  issued token (tokens expire after an hour). Throws AdminApiError { status, code, errors }.
*/
export async function adminRequest(path, opts = {}) {
  const user = auth.currentUser
  if (!user) throw new AdminApiError('Please sign in.', 401, 'UNAUTHENTICATED')
  let res = await send(path, opts, await user.getIdToken())
  if (res.status === 401) res = await send(path, opts, await user.getIdToken(true))
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const fallback = res.status === 404 ? 'This admin endpoint was not found on the server.' : 'Something went wrong. Try again.'
    throw new AdminApiError(data?.message || fallback, res.status, data?.code, data?.errors)
  }
  return data
}

/* Public endpoints (no token). A throw-away query value skips the 60 second CDN cache. */
export async function publicRequest(path, { fresh = false } = {}) {
  const url = buildUrl(path, fresh ? { _: Date.now() } : undefined)
  let res
  try { res = await fetch(url) } catch { throw new AdminApiError('Could not reach the server.', 0, 'NETWORK') }
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new AdminApiError(data?.message || 'Request failed.', res.status, data?.code)
  return data
}

/* File download with the token (CSV export). */
export async function adminDownload(path, query, filename) {
  const user = auth.currentUser
  if (!user) throw new AdminApiError('Please sign in.', 401, 'UNAUTHENTICATED')
  const res = await send(path, { query }, await user.getIdToken())
  if (!res.ok) throw new AdminApiError((await res.json().catch(() => null))?.message || 'Download failed.', res.status)
  const url = URL.createObjectURL(await res.blob())
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
