import { PEOPLE } from './people.js'

/*
  Executive Committee page. Add a person to PEOPLE in data/people.js, then list the id here
  in the order the cards should appear (the order of the posts, from the top).
  `groups` lets you split the page under headings; leave a single group for one list.
*/
export const COMMITTEE = {
  session: '2025-26',
  groups: [
    { title: '', members: ['president', 'gs', 'ags'] },
  ],
}

export const committeePeople = (ids) => ids.map((id) => ({ id, ...PEOPLE[id] })).filter((p) => p.name)
