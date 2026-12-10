import { useEffect, useRef } from 'react'

/*
  "It worked" screen: heading, message, a list of details and optional buttons.
    details   [{ label, value }]  (Application ID, name, position, institution, status ...)
    status    optional text shown as a badge, for example "Pending Review"
  The heading takes focus on mount, so screen readers announce the result.
*/
export default function SuccessCard({ title, message, details = [], status, statusLabel = 'Application Status', children }) {
  const h = useRef(null)
  useEffect(() => { h.current?.focus() }, [])
  return (
    <section className="panel sucard" aria-labelledby="sucard-h">
      <h2 className="h3 sucard__h" id="sucard-h" tabIndex={-1} ref={h}>{title}</h2>
      {message && <p className="sucard__msg">{message}</p>}
      {details.length > 0 && (
        <dl className="review sucard__list">
          {details.map((d) => <div key={d.label}><dt>{d.label}</dt><dd className={d.strong ? 'sucard__id' : undefined}>{d.value}</dd></div>)}
          {status && <div><dt>{statusLabel}</dt><dd><span className="badge">{status}</span></dd></div>}
        </dl>
      )}
      {children && <div className="row">{children}</div>}
    </section>
  )
}
