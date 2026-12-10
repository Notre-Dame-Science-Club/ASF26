import { useId } from 'react'

/* Search box plus any number of filter controls (children). Reset shows only when something is set. */
export default function FilterBar({ search, onSearch, searchLabel = 'Search', placeholder = 'Search', children, dirty = false, onReset, hint }) {
  const id = useId()
  return (
    <form className="adm-filters" role="search" onSubmit={(e) => e.preventDefault()}>
      {onSearch && (
        <div className="adm-field adm-filters__search">
          <label htmlFor={id}>{searchLabel}</label>
          <input id={id} type="search" value={search || ''} placeholder={placeholder} onChange={(e) => onSearch(e.target.value)} />
        </div>
      )}
      {children}
      {dirty && onReset && <button type="button" className="btn btn--ghost btn--sm" onClick={onReset}>Reset filters</button>}
      {hint && <p className="adm-filters__hint muted">{hint}</p>}
    </form>
  )
}
