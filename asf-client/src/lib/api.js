import { auth } from './firebase.js'
import { turnstileToken } from './turnstile.js'

const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

const TURNSTILE_PATHS = {
  '/api/auth/telegram-otp/request': 'otp-request',
  '/api/registrations': 'registration',
  '/api/applications/crdr': 'crdr-apply',
  '/api/applications/club': 'club-apply',
  '/api/uploads/ticket': 'upload',
}

export async function request(path, options = {}) {
  const headers = {}
  const turnstileAction = (options.method || 'GET') === 'POST' ? TURNSTILE_PATHS[path] : null
  if (turnstileAction && !(path === '/api/uploads/ticket' && options.body?.purpose === 'admin_content')) {
    const token = await turnstileToken(turnstileAction)
    if (token) headers['X-Turnstile-Token'] = token
  }
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  if (auth.currentUser) headers.Authorization = `Bearer ${await auth.currentUser.getIdToken()}`
  const res = await fetch(`${BASE}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const err = new Error(data?.message || 'Something went wrong. Try again.')
    err.status = res.status
    err.code = data?.code            // stable code from the API, for example PORTAL_NOT_OPEN
    err.errors = data?.errors        // field errors [{ path, message }] when the code is VALIDATION_FAILED
    throw err
  }
  return data
}

// Public GET without the Authorization header, so the edge cache can serve it (portal state, settings).
export async function publicRequest(path) {
  const res = await fetch(`${BASE}${path}`)
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) { const err = new Error(data?.message || 'Could not load.'); err.status = res.status; throw err }
  return data
}

export const getMe = () => request('/api/users/me')
export const createProfile = (body) => request('/api/users', { method: 'POST', body })
// Step 10: complete or edit division, district, WhatsApp, Facebook and phone on an existing profile (not portal-gated)
export const updateMyProfile = (body) => request('/api/users/me/profile', { method: 'PATCH', body })
export const searchInstitutions = (search) => request(`/api/institutions?search=${encodeURIComponent(search)}`)
export const createInstitution = (name) => request('/api/institutions', { method: 'POST', body: { name } })
export const getTeammate = (email) => request(`/api/users/teammate?email=${encodeURIComponent(email)}`)
export const getTeammateByPhone = (phone) => request(`/api/users/teammate?phone=${encodeURIComponent(phone)}`)
export const getSegments = () => request('/api/segments')
// Dates, venue, general fee and contact details set in the admin panel (planned endpoint, see the backend plan)
export const getPublicSettings = () => request('/api/settings/public')
export const getPortals = () => publicRequest('/api/portals')
export const createPaymentOrder = (body) => request('/api/payments/orders', { method: 'POST', body })
export const startBkashPayment = (orderCode) => request('/api/payments/bkash/create', { method: 'POST', body: { orderCode } })
export const checkPaymentOrder = (code) => request(`/api/payments/orders/${code}/check`, { method: 'POST' })
export const getMyPaymentOrders = () => request('/api/payments/orders/mine')
export const submitManualPayment = (code, body) => request(`/api/payments/orders/${code}/manual`, { method: 'POST', body })
export const getMyPortals = () => request('/api/me/portals')
export const getMyRegistrations = () => request('/api/registrations/mine')
export const createRegistration = (body) => request('/api/registrations', { method: 'POST', body })
export const cancelRegistration = (id) => request(`/api/registrations/${id}`, { method: 'DELETE' })
export const getNotifications = () => request('/api/notifications')
export const markNotificationRead = (id) => request(`/api/notifications/${id}/read`, { method: 'PATCH' })
export const markAllNotificationsRead = () => request('/api/notifications/read-all', { method: 'PATCH' })
export const getAnnouncements = () => request('/api/announcements')

// CR / DR applications (the old generic POST /api/applications was retired in Step 6)
export const submitCrdrApplication = (body) => request('/api/applications/crdr', { method: 'POST', body })
export const getMyCrdrApplication = () => request('/api/applications/crdr/mine')
export const submitClubApplication = (body) => request('/api/applications/club', { method: 'POST', body })
export const getMyClubApplication = () => request('/api/applications/club/mine')

// Promo codes (Step 9). validate answers { valid, kind } only (kind = crdr | club).
export const validatePromoCode = (code) => request(`/api/referral-codes/validate/${encodeURIComponent(code)}`)
export const updatePromoCodes = (body) => request('/api/users/me/promo-codes', { method: 'PATCH', body })
export const getMyPromoter = () => request('/api/promoters/me')
export const getMyCredits = (portal, page = 1) => request(`/api/promoters/me/credits?portal=${portal}&page=${page}`)

// Downloads the signed-in promoter's certificate PDF (needs the Authorization header, so a plain link cannot be used).
export async function downloadMyCertificate(portal) {
  const res = await fetch(`${BASE}/api/promoters/me/certificate.pdf?portal=${portal}`, { headers: { Authorization: `Bearer ${await auth.currentUser.getIdToken()}` } })
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.message || 'Could not download the certificate.')
  const url = URL.createObjectURL(await res.blob())
  Object.assign(document.createElement('a'), { href: url, download: 'ASF26-certificate.pdf' }).click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// Step 14C: registration confirmation PDF (signed in) and the public verify lookup behind the QR code.
export async function downloadMyReceipt() {
  const res = await fetch(`${BASE}/api/me/registration-confirmation.pdf`, { headers: { Authorization: `Bearer ${await auth.currentUser.getIdToken()}` } })
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.message || 'Could not download the confirmation.')
  const url = URL.createObjectURL(await res.blob())
  Object.assign(document.createElement('a'), { href: url, download: 'ASF26-registration-confirmation.pdf' }).click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export const getVerification = (code) => publicRequest(`/api/verify/${encodeURIComponent(code)}`)

// Submissions for online events
export const getMySubmissions = () => request('/api/submissions/me')
export const createSubmission = (body) => request('/api/submissions', { method: 'POST', body })
export const updateSubmission = (id, body) => request(`/api/submissions/${id}`, { method: 'PATCH', body })
export const deleteSubmission = (id) => request(`/api/submissions/${id}`, { method: 'DELETE' })

// Step 13: club offline bulk registration (approved clubs only; the server checks)
export const getBulkEvents = () => request('/api/club-bulk/events')
export const previewBulkRows = (rows) => request('/api/club-bulk/preview', { method: 'POST', body: { rows } })
export const submitBulkBatch = (rows, note) => request('/api/club-bulk/batches', { method: 'POST', body: { rows, ...(note ? { note } : {}) } })
export const getMyBulkBatches = () => request('/api/club-bulk/batches')
export const getMyBulkBatch = (id) => request(`/api/club-bulk/batches/${id}`)

// Step 14A (plan v5): passes. The admin calls (list, stats, grant, revoke) go through admin/lib/useAdminApi.js, not through here.
export const getMyPass = () => request('/api/me/pass')

// Telegram OTP login: phone number in, OTP arrives in Telegram (not SMS).
export const requestTelegramOtp = (phone) =>
  request('/api/auth/telegram-otp/request', { method: 'POST', body: { phone } })
export const verifyTelegramOtp = (phone, code) =>
  request('/api/auth/telegram-otp/verify', { method: 'POST', body: { phone, code } })
