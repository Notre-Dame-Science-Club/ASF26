// Cloudflare Turnstile (free tier), env-gated: without VITE_TURNSTILE_SITE_KEY
// this is a no-op and requests behave exactly as before. Set the site key in
// the frontend and TURNSTILE_SECRET_KEY in the backend together.
const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY
let scriptPromise = null

function loadScript() {
  if (window.turnstile) return Promise.resolve()
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      s.async = true
      s.onload = resolve
      s.onerror = () => reject(new Error('Human verification could not load. Check your connection and try again.'))
      document.head.appendChild(s)
    })
  }
  return scriptPromise
}

export async function turnstileToken(action) {
  if (!SITE_KEY) return null
  await loadScript()
  return new Promise((resolve, reject) => {
    const holder = document.createElement('div')
    holder.style.cssText = 'position:fixed;inset:auto 0 0 0;display:flex;justify-content:center;z-index:9999'
    document.body.appendChild(holder)
    const cleanup = () => holder.remove()
    const timer = setTimeout(() => { cleanup(); reject(new Error('Human verification timed out. Please try again.')) }, 120000)
    const widgetId = window.turnstile.render(holder, {
      sitekey: SITE_KEY,
      action,
      appearance: 'interaction-only',
      callback: (token) => { clearTimeout(timer); cleanup(); resolve(token) },
      'error-callback': () => { clearTimeout(timer); cleanup(); reject(new Error('Human verification failed. Please try again.')) },
      'expired-callback': () => { try { window.turnstile.reset(widgetId) } catch { /* retry on next submit */ } },
    })
    window.turnstile.execute(widgetId)
  })
}
