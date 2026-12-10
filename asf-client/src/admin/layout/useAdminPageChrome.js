import { useEffect } from 'react'

/*
  Whole admin area (mounted once in AdminApp): no animated background (body.is-admin switches it
  off in admin.css) and a noindex tag so search engines skip it.
*/
export default function useAdminChrome() {
  useEffect(() => {
    document.body.classList.add('is-admin')
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    return () => { document.body.classList.remove('is-admin'); meta.remove() }
  }, [])
}

/* Per page: sets the browser tab title. */
export function useAdminTitle(title) {
  useEffect(() => { document.title = `${title} | Admin | NDSC` }, [title])
}
