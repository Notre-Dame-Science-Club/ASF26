import { Link } from 'react-router-dom'
import { CLUB } from '../data/site.js'

export default function Footer() {
  return (
    <footer className="foot">
      <div className="wrap foot__grid">
        <div>
          <h2 className="foot__h">{CLUB.name}</h2>
          <p className="muted">Founded on 18 September 1955. {CLUB.motto}.</p>
        </div>
        <div>
          <h3 className="foot__h">Find us</h3>
          <ul>
            <li><a href={CLUB.maps} target="_blank" rel="noopener noreferrer">Open in Google Maps</a></li>
            <li><Link to="/register">Register now</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="foot__h">Visit</h3>
          <p className="muted">College phone: {CLUB.phone || 'To be announced'}</p>
        </div>
        <div>
          <h3 className="foot__h">Contact</h3>
          <ul>
            <li>{CLUB.facebook ? <a href={CLUB.facebook} target="_blank" rel="noopener noreferrer">Facebook</a> : <span className="muted">Facebook</span>}</li>
            <li>{CLUB.instagram ? <a href={CLUB.instagram} target="_blank" rel="noopener noreferrer">Instagram</a> : <span className="muted">Instagram</span>}</li>
          </ul>
        </div>
      </div>
      <p className="wrap foot__copy">{CLUB.copyright}</p>
    </footer>
  )
}
