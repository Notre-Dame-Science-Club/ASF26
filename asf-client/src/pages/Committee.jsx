import useCommittee from '../lib/useCommittee.js'
import PageHead from '../components/PageHead.jsx'
import PersonCard from '../components/people/PersonCard.jsx'
import { COMMITTEE, committeePeople } from '../data/committee.js'

export default function Committee() {
  const live = useCommittee()
  const groups = live
    ? [...new Set(live.map((p) => p.group || ''))].map((title) => ({ title, people: live.filter((p) => (p.group || '') === title) }))
    : COMMITTEE.groups.map((g) => ({ title: g.title, people: committeePeople(g.members) }))
  return (
    <>
      <PageHead kicker="Executive committee" title={`Executive Committee ${COMMITTEE.session}`}
        lede="The students of the Notre Dame Science Club who organize the festival."
        description={`The ${COMMITTEE.session} Executive Committee of the Notre Dame Science Club (NDSC), organizers of the Notre Dame Annual Science Festival & GKC.`} />
      <section className="wrap">
        {groups.map((g) => (
          <div key={g.title || 'all'} className="cgroup">
            {g.title && <h2 className="h3 cgroup__t">{g.title}</h2>}
            <ul className="people">
              {g.people.map((p) => <PersonCard key={p.id} person={p} />)}
            </ul>
          </div>
        ))}
      </section>
    </>
  )
}
