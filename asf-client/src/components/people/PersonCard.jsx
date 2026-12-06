import '../../styles/people.css'
import ContactLinks from './ContactLinks.jsx'

/* Photo, name and post. Pass `contact` to add the call, WhatsApp, email and Facebook buttons. */
export default function PersonCard({ person: p, contact = false }) {
  return (
    <li className="person">
      <div className="person__photo">
        <img src={p.photo} alt={`${p.name}, ${p.post}`} loading="lazy" width="720" height="900" />
      </div>
      <div className="person__body">
        <p className="person__post">{p.post}</p>
        <h3 className="person__name">{p.name}</h3>
        {contact && <ContactLinks person={p} />}
      </div>
    </li>
  )
}
