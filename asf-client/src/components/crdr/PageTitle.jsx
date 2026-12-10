import { useEffect } from 'react'
import { FEST_TITLE } from '../../data/site.js'

/* Sets the browser tab title. The page's own h1 is the hero heading. */
export default function PageTitle({ title }) {
  useEffect(() => { document.title = `${title} | ${FEST_TITLE}` }, [title])
  return null
}
