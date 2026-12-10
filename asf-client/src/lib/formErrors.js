/* Helpers shared by the form kit (components/form) and every form built on it. */

// The id the kit gives the control of a field called `name`. ErrorSummary links to it.
export const fieldId = (name) => `f-${String(name).replace(/[^\w-]/g, '-')}`

// Turn an API error ({ errors: [{ path, message }] }) into { path: message }. First message per path wins.
export function errorsFromApi(err) {
  const out = {}
  for (const e of err?.errors || []) if (e?.path && !out[e.path]) out[e.path] = e.message
  return out
}

// Count of non-empty messages in an { name: message } map.
export const countErrors = (errors) => Object.values(errors || {}).filter(Boolean).length

// Words in a text, the same way the live counter counts them.
export const countWords = (text) => (String(text || '').trim().match(/\S+/g) || []).length
