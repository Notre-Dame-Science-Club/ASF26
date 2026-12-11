import { useEffect, useRef } from 'react'

/*
  Server-paginated table.
    columns: [{ key, header, render?(row), sortable?, align?, className? }]
    sort: { key, dir: 'asc' | 'desc' }, onSortChange({ key, dir })
    page (1-based), pageSize, total, onPageChange(page)
    selectable + selected (Set of row keys) + onSelectedChange(Set)
  The table scrolls sideways inside its own box, never the page.
*/
export default function DataTable({
  caption, columns, rows, rowKey = (r) => r._id || r.id, loading = false, error = '', empty = 'Nothing to show.',
  sort, onSortChange, page = 1, pageSize = 25, total, onPageChange,
  selectable = false, selected, onSelectedChange, onRowClick, onRetry,
}) {
  const allRef = useRef(null)
  const keys = rows.map(rowKey)
  const sel = selected || new Set()
  const chosen = keys.filter((k) => sel.has(k)).length
  const allOn = rows.length > 0 && chosen === rows.length

  useEffect(() => { if (allRef.current) allRef.current.indeterminate = chosen > 0 && !allOn }, [chosen, allOn])

  function toggleAll() {
    const next = new Set(sel)
    if (allOn) keys.forEach((k) => next.delete(k)); else keys.forEach((k) => next.add(k))
    onSelectedChange?.(next)
  }
  function toggleOne(k) {
    const next = new Set(sel)
    if (next.has(k)) next.delete(k); else next.add(k)
    onSelectedChange?.(next)
  }
  function clickSort(col) {
    if (!col.sortable || !onSortChange) return
    onSortChange({ key: col.key, dir: sort?.key === col.key && sort.dir === 'asc' ? 'desc' : 'asc' })
  }

  const count = total ?? rows.length
  const pages = Math.max(1, Math.ceil(count / pageSize))
  const from = count === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(count, (page - 1) * pageSize + rows.length)

  return (
    <div className="adm-table" aria-busy={loading}>
      {error && (
        <div className="adm-alert adm-alert--err" role="alert">
          <span>{error}</span>
          {onRetry && <button type="button" className="btn btn--ghost btn--sm" onClick={onRetry}>Try again</button>}
        </div>
      )}
      <div className="adm-table__scroll" tabIndex={0} role="region" aria-label={caption ? `${caption} (scrolls sideways on small screens)` : 'Table'}>
        <table>
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr>
              {selectable && (
                <th scope="col" className="adm-table__check">
                  <input ref={allRef} type="checkbox" checked={allOn} onChange={toggleAll} aria-label="Select all rows on this page" />
                </th>
              )}
              {columns.map((c) => (
                <th key={c.key} scope="col" className={c.className} style={{ textAlign: c.align }}
                  aria-sort={c.sortable ? (sort?.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none') : undefined}>
                  {c.sortable ? (
                    <button type="button" className="adm-table__sort" onClick={() => clickSort(c)}>
                      {c.header ?? c.label}<span aria-hidden="true">{sort?.key === c.key ? (sort.dir === 'asc' ? ' \u25B2' : ' \u25BC') : ''}</span>
                    </button>
                  ) : (c.header ?? c.label)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && rows.length === 0 && <tr><td colSpan={columns.length + (selectable ? 1 : 0)} className="adm-table__msg">Loading</td></tr>}
            {!loading && !error && rows.length === 0 && <tr><td colSpan={columns.length + (selectable ? 1 : 0)} className="adm-table__msg">{empty}</td></tr>}
            {rows.map((r) => {
              const k = rowKey(r)
              return (
                <tr key={k} className={`${sel.has(k) ? 'is-selected ' : ''}${onRowClick ? 'is-click' : ''}`} onClick={onRowClick ? () => onRowClick(r) : undefined}>
                  {selectable && (
                    <td className="adm-table__check" onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" checked={sel.has(k)} onChange={() => toggleOne(k)} aria-label="Select row" />
                    </td>
                  )}
                  {columns.map((c) => <td key={c.key} className={c.className} style={{ textAlign: c.align }}>{c.render ? c.render(r) : r[c.key]}</td>)}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {onPageChange && (
        <nav className="adm-pager" aria-label="Pagination">
          <span className="muted" aria-live="polite">{count === 0 ? '0 rows' : `${from} to ${to} of ${count}`}</span>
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
