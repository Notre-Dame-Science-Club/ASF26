import { Link } from 'react-router-dom'
import '../styles/footer.css'
import { CALENDAR, CLUB, FEST, FEST_TITLE } from '../data/site.js'
import { LEGACY_YEARS, FEST_SINCE } from '../data/fest.js'
import { I } from './Icons.jsx'


const LINKS = [
  { to: '/', label: 'Home' },
  { to: '/about', label: 'About' },
  { to: '/segments', label: 'Segments' },
  { to: '/schedule', label: 'Schedule' },
  { to: '/committee', label: 'Executive committee' },
  { to: '/how-to-join', label: 'How to join' },
  { to: '/faq', label: 'FAQ' },
  { to: '/join/cr-dr', label: 'Apply as CR & DR' },
  { to: '/join/club-partner', label: 'Apply as Club Partner' },
  { to: '/signup', label: 'Register as Participant' },
  { to: '/login', label: 'Login' },
]

const CONTACT = [
  { href: CLUB.phoneLink, label: CLUB.phone, icon: I.phone },
  { href: `mailto:${CLUB.email}`, label: CLUB.email, icon: I.mail },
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
            <span className="foot__logo"><img src={CLUB.ndcLogo} alt="Notre Dame College logo" width="72" height="72" loading="lazy" /></span>
            <p><span className="foot__by">Hosted by</span><b>Notre Dame College</b><span className="muted">Dhaka</span></p>
          </div>
          <div className="foot__org foot__org--end">
            <p><span className="foot__by">Organized by</span><b>{CLUB.name}</b><span className="muted">Est. {CLUB.founded}</span></p>
            <span className="foot__logo"><img src={CLUB.ndscLogo} alt="Notre Dame Science Club logo" width="72" height="72" loading="lazy" /></span>
          </div>
        </div>

        <div className="foot__grid">
          <div className="foot__fest">
            <img className="foot__festlogo" src={CLUB.festLogo} alt="" width="220" height="162" loading="lazy" />
            <h2 className="foot__h">{FEST_TITLE}</h2>
            <p className="muted">The largest college-level science festival in Bangladesh, held every year since {FEST_SINCE}. {LEGACY_YEARS} years of curiosity, competition and discovery.</p>
            <dl className="foot__facts">
              <div><dt>Date</dt><dd><a href={CALENDAR.google} target="_blank" rel="noopener noreferrer" className="foot__link">{FEST.date}</a><br /><a href={CALENDAR.google} target="_blank" rel="noopener noreferrer" className="foot__link">📅 Add to calendar</a>{' · '}<a href={CALENDAR.ics} className="foot__link">Apple / other (.ics)</a></dd></div>
              <div><dt>Venue</dt><dd><a href={FEST.venueUrl} target="_blank" rel="noopener noreferrer" className="foot__link">{FEST.venue}</a></dd></div>
            </dl>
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
