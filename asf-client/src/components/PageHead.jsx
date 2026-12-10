import { useEffect } from 'react'
import { FEST_TITLE } from '../data/site.js'

const SITE_URL = 'https://asf26.ndscbd.net'
const DEFAULT_DESCRIPTION = `${FEST_TITLE}, organized by the Notre Dame Science Club, Dhaka. Science in the service of man.`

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

/**
 * kicker/title/lede: as before (visible page heading).
 * description: optional, used for <meta name="description"> and Open Graph/Twitter tags on this page.
 *   Falls back to the site-wide festival description when omitted.
 * noindex: pass true on private/account pages (dashboard, login, setup, portal areas) so search
 *   engines are told not to index them, instead of letting them show up with the wrong snippet.
 */
export default function PageHead({ kicker, title, lede, description, noindex = false }) {
  useEffect(() => {
    const fullTitle = `${title} | ${FEST_TITLE}`
    document.title = fullTitle
    const desc = noindex ? DEFAULT_DESCRIPTION : (description || DEFAULT_DESCRIPTION)
    setMeta('name', 'description', desc)
    setMeta('property', 'og:title', fullTitle)
    setMeta('property', 'og:description', desc)
    setMeta('property', 'og:url', SITE_URL + window.location.pathname)
    setMeta('name', 'twitter:title', fullTitle)
    setMeta('name', 'twitter:description', desc)
    setCanonical(SITE_URL + window.location.pathname)
    setMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow')
  }, [title, description, noindex])

  return (
    <header className="phead wrap">
      <p className="kicker">{kicker}</p>
      <h1>{title}</h1>
      {lede && <p className="lede">{lede}</p>}
    </header>
  )
}
