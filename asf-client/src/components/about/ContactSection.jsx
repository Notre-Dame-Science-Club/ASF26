import useCommittee from '../../lib/useCommittee.js'
import PersonCard from '../people/PersonCard.jsx'
import { PEOPLE, CONTACT_IDS } from '../../data/people.js'

/* "For further information, please contact": General Secretary, Associate General Secretary, President. */
export default function ContactSection() {
  const listed = useCommittee()?.filter((p) => p.showInContacts)
  const people = listed?.length ? listed : CONTACT_IDS.map((id) => ({ id, ...PEOPLE[id] }))
  return (
    <section className="wrap section about__contact" aria-labelledby="contact-h">
      <p className="kicker">Get in touch</p>
      <h2 className="about__title about__title--sm" id="contact-h">For further information, please contact</h2>
      <ul className="people">
        {people.map((p) => <PersonCard key={p.id} person={p} contact />)}
      </ul>
    </section>
  )
}
