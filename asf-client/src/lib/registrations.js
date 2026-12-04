/* Registrations are stored in this browser only (no backend yet).
   Replace save()/find() with API calls when a server exists. */
const KEY = 'ndsc26.registrations'

const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || [] } catch { return [] } }
const write = (list) => { try { localStorage.setItem(KEY, JSON.stringify(list)) } catch { /* storage blocked */ } }

export const newId = () => 'NDSC26-' + Math.random().toString(36).slice(2, 8).toUpperCase()
export const listLocal = () => read()
export function save(entry) {
  const rec = { ...entry, id: newId(), status: 'pending', createdAt: new Date().toISOString() }
  write([rec, ...read()])
  return rec
}
export const digits = (s) => String(s).replace(/\D/g, '')
export const find = (id, phone) =>
  read().find((r) => r.id.toUpperCase() === id.trim().toUpperCase() && digits(r.phone) === digits(phone)) || null
