import { Link } from 'react-router-dom'
import { CLUB } from '../data/site.js'

/* Small inline icons so the footer needs no extra packages. */
const Svg = ({ children }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{children}</svg>
)
const I = {
  phone: <Svg><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" /></Svg>,
  mail: <Svg><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-10 6L2 7" /></Svg>,
  pin: <Svg><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z" /><circle cx="12" cy="10" r="3" /></Svg>,
  out: <Svg><path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /></Svg>,
  facebook: <Svg><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" /></Svg>,
  instagram: <Svg><rect x="2" y="2" width="20" height="20" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r=".6" fill="currentColor" /></Svg>,
  youtube: <Svg><path d="M22.5 7.2a2.8 2.8 0 0 0-2-2C18.8 4.8 12 4.8 12 4.8s-6.8 0-8.5.4a2.8 2.8 0 0 0-2 2A29 29 0 0 0 1 12a29 29 0 0 0 .5 4.8 2.8 2.8 0 0 0 2 2c1.7.4 8.5.4 8.5.4s6.8 0 8.5-.4a2.8 2.8 0 0 0 2-2A29 29 0 0 0 23 12a29 29 0 0 0-.5-4.8z" /><path d="m10 15 5-3-5-3z" /></Svg>,
  linkedin: <Svg><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6zM2 9h4v12H2z" /><circle cx="4" cy="4" r="2" /></Svg>,
}

const LINKS = [
  { to: '/', label: 'Home' },
  { to: '/story', label: 'Story' },
  { to: '/events', label: 'Events' },
  { to: '/how-to-join', label: 'How to join' },
  { to: '/rules', label: 'Rules' },
  { to: '/faq', label: 'FAQ' },
  { to: '/signup', label: 'Register now' },
  { to: '/login', label: 'Login' },
]

const CONTACT = [
  { href: CLUB.phoneLink, label: CLUB.phone, icon: I.phone },
  { href: `mailto:${CLUB.email}`, label: CLUB.email, icon: I.mail },
  { href: CLUB.maps, label: CLUB.address, icon: I.pin, external: true },
  { href: CLUB.maps, label: 'Open in Google Maps', icon: I.out, external: true },
]

const SOCIALS = [
  { href: CLUB.facebook, label: 'Facebook', icon: I.facebook },
  { href: CLUB.instagram, label: 'Instagram', icon: I.instagram },
  { href: CLUB.youtube, label: 'YouTube', icon: I.youtube },
  { href: CLUB.linkedin, label: 'LinkedIn', icon: I.linkedin },
]

const Ext = ({ href, external, children }) => (
  <a href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className="foot__link">{children}</a>
)

export default function Footer() {
  return (
    <footer className="foot">
      <div className="wrap">
        <div className="foot__orgs">
          <div className="foot__org">
            <span className="foot__logo foot__logo--ndc"><img src={CLUB.ndcLogo} alt="Notre Dame College logo" width="72" height="72" loading="lazy" /></span>
            <p><span className="foot__by">Hosted by</span><b>Notre Dame College</b><span className="muted">Dhaka</span></p>
          </div>
          <div className="foot__org foot__org--end">
            <p><span className="foot__by">Organized by</span><b>{CLUB.name}</b><span className="muted">Est. {CLUB.founded}</span></p>
            <span className="foot__logo"><img src={CLUB.logo} alt="Notre Dame Science Club logo" width="72" height="72" loading="lazy" /></span>
          </div>
        </div>

        <div className="foot__grid">
          <div>
            <h2 className="foot__h">{CLUB.short} Fest 2026</h2>
            <p className="muted">The pioneer science club of South Asia, founded in {CLUB.founded} at {CLUB.college}. {CLUB.motto}.</p>
          </div>
          <div>
            <h3 className="foot__h">Festival</h3>
            <ul>{LINKS.map((l) => <li key={l.to}><Link to={l.to} className="foot__link">{l.label}</Link></li>)}</ul>
          </div>
          <div>
            <h3 className="foot__h">Contact</h3>
            <ul>{CONTACT.map((c) => <li key={c.label}><Ext href={c.href} external={c.external}><span className="foot__ic">{c.icon}</span><span>{c.label}</span></Ext></li>)}</ul>
          </div>
          <div>
            <h3 className="foot__h">Follow us</h3>
            <ul>{SOCIALS.map((c) => <li key={c.label}><Ext href={c.href} external><span className="foot__ic">{c.icon}</span><span>{c.label}</span></Ext></li>)}</ul>
          </div>
        </div>

        <p className="foot__copy">{CLUB.copyright}</p>
      </div>
    </footer>
  )
}
