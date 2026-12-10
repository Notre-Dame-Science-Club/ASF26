/* A status as TEXT plus a colour and a shape, so colour is never the only signal. */
const MAP = {
  open: ['ok', 'Open'], coming_soon: ['soon', 'Soon'], closed: ['closed', 'Closed'],
  pending: ['soon', 'Pending'], shortlisted: ['info', 'Shortlisted'], waitlisted: ['soon', 'Waitlisted'],
  approved: ['ok', 'Approved'], approving: ['soon', 'Approving'], rejected: ['closed', 'Rejected'],
  confirmed: ['ok', 'Confirmed'], sent: ['ok', 'Sent'], failed: ['closed', 'Failed'],
}

export default function StatusBadge({ status, label }) {
  const [tone, text] = MAP[status] || ['info', status || 'Unknown']
  return <span className={`adm-badge adm-badge--${tone}`}><i aria-hidden="true" />{label || text}</span>
}
