import PageHead from '../components/PageHead.jsx'
import PersonCard from '../components/people/PersonCard.jsx'
import { COMMITTEE, committeePeople } from '../data/committee.js'

export default function Committee() {
  return (
    <>
      <PageHead kicker="Executive committee" title={`Executive Committee ${COMMITTEE.session}`}
        lede="The students of the Notre Dame Science Club who organize the festival." />
      <section className="wrap">
        {COMMITTEE.groups.map((g) => (
          <div key={g.title || 'all'} className="cgroup">
            {g.title && <h2 className="h3 cgroup__t">{g.title}</h2>}
            <ul className="people">
              {committeePeople(g.members).map((p) => <PersonCard key={p.id} person={p} />)}
            </ul>
          </div>
        ))}
      </section>
    </>
  )
}
