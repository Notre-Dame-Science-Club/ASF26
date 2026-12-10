import { DISTRICTS_BY_DIVISION, DIVISIONS } from '../../data/bdGeo.js'

export const BULK_LIMIT = 200
export const PAGE_SIZE = 50
export const STATUSES = ['pending', 'shortlisted', 'waitlisted', 'approved', 'rejected']
export const STATUS_LABEL = { pending: 'Pending', shortlisted: 'Shortlisted', waitlisted: 'Waitlisted', approved: 'Approved', rejected: 'Rejected' }
export const REACH_LABEL = { below_50: 'Below 50', '50_100': '50 to 100', '100_200': '100 to 200', '200_500': '200 to 500', '500_plus': '500+' }
export const districtOptions = (d) => DISTRICTS_BY_DIVISION[d] || DIVISIONS.flatMap((x) => DISTRICTS_BY_DIVISION[x]).sort()

export const cleanFilters = (f) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, String(v).trim()]).filter(([, v]) => v))

export function bulkBody({ portal, status, ids, filters, allMatching, reason, sendEmail, confirmCount }) {
  const body = { portal, status, sendEmail }
  if (allMatching) body.filter = cleanFilters(filters)
  else body.ids = [...ids]
  if (reason.trim().length >= 3) body.reason = reason.trim()
  else if (status === 'rejected' && confirmCount === undefined) body.reason = 'preview'
  if (confirmCount === undefined) body.dryRun = true
  else body.confirmCount = confirmCount
  return body
}

export function emailNote(status, sendEmail, isTest) {
  if (isTest) return 'no email (test)'
  if (status === 'approved') return 'sends email'
  if (status === 'rejected' || status === 'waitlisted') return sendEmail ? 'sends email' : 'no email'
  return 'no email'
}

export function reviewToast(change) {
  if (!change) return 'Saved'
  if (change.outcome === 'unchanged') return 'Already in that status. Nothing sent.'
  return change.emailQueued ? 'Saved. Email queued.' : 'Saved. No email sent.'
}
