import { validatePromoCode } from './api.js'

/* Step 9a. A visitor arrives with /signup?code=ASF-XXXXXXXX. The code is kept in sessionStorage until the
   profile is created, then put in the field that matches its kind (crdr or club). */
const KEY = 'ndsc26.promo'
export const PROMO_FORMAT = /^ASF-[A-Z0-9]{8}$/
export const cleanCode = (v) => String(v || '').trim().toUpperCase()

export function captureCodeFromUrl(search) {
  const code = cleanCode(new URLSearchParams(search).get('code'))
  if (!PROMO_FORMAT.test(code)) return
  try { sessionStorage.setItem(KEY, code) } catch { /* storage blocked */ }
}
export function savedCode() {
  try { const v = cleanCode(sessionStorage.getItem(KEY)); return PROMO_FORMAT.test(v) ? v : '' } catch { return '' }
}
export function clearSavedCode() {
  try { sessionStorage.removeItem(KEY) } catch { /* storage blocked */ }
}
/* Asks the server (valid + kind only). Returns { code, kind } or null. Never throws. */
export async function placeSavedCode() {
  const code = savedCode()
  if (!code) return null
  try {
    const r = await validatePromoCode(code)
    return r?.data?.valid === true && (r.data.kind === 'crdr' || r.data.kind === 'club') ? { code, kind: r.data.kind } : null
  } catch { return null }
}
