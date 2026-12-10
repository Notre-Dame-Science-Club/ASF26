import { useEffect } from 'react'
import { FEST_TITLE } from '../../data/site.js'

const SITE_URL = 'https://asf26.ndscbd.net'

function setMeta(attr, key, content) {
  if (!content) return
  let el = document.querySelector(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function setCanonical(href) {
  let el = document.querySelector('link[rel="canonical"]')
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', 'canonical')
    document.head.appendChild(el)
  }
  el.setAttribute('href', href)
}

/* Sets the browser tab title, meta description, Open Graph tags and canonical link.
   The page's own h1 is the hero heading. description is optional (falls back to subtitle). */
export default function PageTitle({ title, description }) {
  useEffect(() => {
    const fullTitle = `${title} | ${FEST_TITLE}`
    document.title = fullTitle
    const desc = description || `${title} — ${FEST_TITLE}, organized by the Notre Dame Science Club, Dhaka.`
    setMeta('name', 'description', desc)
    setMeta('property', 'og:title', fullTitle)
    setMeta('property', 'og:description', desc)
    setMeta('property', 'og:url', SITE_URL + window.location.pathname)
    setMeta('name', 'twitter:title', fullTitle)
    setMeta('name', 'twitter:description', desc)
    setCanonical(SITE_URL + window.location.pathname)
    setMeta('name', 'robots', 'index, follow')
  }, [title, description])
  return null
}
