/*
  Accepts the list shapes the API may use and returns one: { items, total, page, pageSize, totalPages }.
    { data: [...], meta|pagination: { total, page, limit } }
    { data: { items|results|logs: [...], total, page, limit } }
*/
export function normalizePage(res, fallbackPageSize = 25) {
  const d = res?.data
  const items = Array.isArray(d) ? d : (d?.items ?? d?.results ?? d?.logs ?? d?.data ?? [])
  const meta = res?.meta || res?.pagination || (Array.isArray(d) ? {} : d) || {}
  const total = Number(meta.total ?? meta.totalItems ?? meta.count ?? items.length) || 0
  const page = Number(meta.page ?? 1) || 1
  const pageSize = Number(meta.limit ?? meta.pageSize ?? fallbackPageSize) || fallbackPageSize
  const totalPages = Number(meta.totalPages ?? meta.pages ?? Math.max(1, Math.ceil(total / pageSize))) || 1
  return { items: Array.isArray(items) ? items : [], total, page, pageSize, totalPages }
}
