import { auth } from './firebase.js'

const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

async function request(path, options = {}) {
  const headers = {}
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
    throw err
  }
  return data
}

export const getMe = () => request('/api/users/me')
export const createProfile = (body) => request('/api/users', { method: 'POST', body })
export const searchInstitutions = (search) => request(`/api/institutions?search=${encodeURIComponent(search)}`)
export const createInstitution = (name) => request('/api/institutions', { method: 'POST', body: { name } })
export const getTeammate = (email) => request(`/api/users/teammate?email=${encodeURIComponent(email)}`)
export const getSegments = () => request('/api/segments')
export const getMyRegistrations = () => request('/api/registrations/mine')
export const createRegistration = (body) => request('/api/registrations', { method: 'POST', body })
export const cancelRegistration = (id) => request(`/api/registrations/${id}`, { method: 'DELETE' })
export const getNotifications = () => request('/api/notifications')
export const markNotificationRead = (id) => request(`/api/notifications/${id}/read`, { method: 'PATCH' })
export const markAllNotificationsRead = () => request('/api/notifications/read-all', { method: 'PATCH' })
export const getAnnouncements = () => request('/api/announcements')
