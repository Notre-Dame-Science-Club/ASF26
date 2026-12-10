import { Thumb } from './parts.jsx'

/*
 * CR/DR applicants as a photo grid, the way /committee shows people: photo, name below,
 * then the must-have basics (college, class, district) in small text. Same rows/paging
 * as the table view (Applications.jsx), just a different layout. Clicking a card opens
 * the same review drawer as clicking a table row.
 */
export default function ApplicantGallery({ rows, loading, error, onRetry, onOpen, page, pageSize, total, onPageChange }) {
  const pages = Math.max(1, Math.ceil((total ?? 0) / pageSize))
  return (
    <div className="adm-gallery-wrap">
      {error && (
        <div className="adm-alert adm-alert--err" role="alert">
          <span>{error}</span>
          {onRetry && <button type="button" className="btn btn--ghost btn--sm" onClick={onRetry}>Try again</button>}
        </div>
      )}
      {loading && rows.length === 0 && <p className="adm-table__msg">Loading</p>}
      {!loading && !error && rows.length === 0 && <p className="adm-table__msg">No applications match.</p>}
      {rows.length > 0 && (
        <ul className="adm-gallery">
          {rows.map((r) => (
            <li key={r.id} className="adm-gcard">
              <button type="button" className="adm-gcard__btn" onClick={() => onOpen(r.id)}>
                <span className="adm-gcard__photo"><Thumb src={r.thumb} large /></span>
                <span className="adm-gcard__name">{r.name}</span>
                <span className="adm-gcard__meta">
                  <span>{r.institution || '—'}{r.institutionType ? ` (${r.institutionType})` : ''}</span>
                  {r.classLevel && <span>{r.classLevel}</span>}
                  <span>{r.district ? `${r.district}, ${r.division}` : (r.division || '—')}</span>
                  <span className="adm-gcard__code">{r.applicationCode}{r.isTestData ? ' (test)' : ''}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {total > 0 && (
        <nav className="adm-pager" aria-label="Pagination">
          <span className="muted">{(page - 1) * pageSize + 1}–{Math.min(total, (page - 1) * pageSize + rows.length)} of {total}</span>
          <div className="adm-pager__btns">
            <button type="button" className="btn btn--ghost btn--sm" disabled={page <= 1 || loading} onClick={() => onPageChange(page - 1)}>Previous</button>
            <span className="muted">Page {page} of {pages}</span>
            <button type="button" className="btn btn--ghost btn--sm" disabled={page >= pages || loading} onClick={() => onPageChange(page + 1)}>Next</button>
          </div>
        </nav>
      )}
    </div>
  )
}
