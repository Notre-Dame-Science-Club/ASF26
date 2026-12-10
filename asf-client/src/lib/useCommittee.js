import { useEffect, useState } from 'react'
import { publicRequest } from './api.js'

/* People from the API; null until loaded or when empty, so pages keep their static fallback. */
export default function useCommittee() {
  const [people, setPeople] = useState(null)
  useEffect(() => {
    publicRequest('/api/committee')
      .then((r) => r.data?.length && setPeople(r.data.map((p) => ({ ...p, id: p._id, photo: p.photoUrl, facebook: p.facebookUrl }))))
      .catch(() => {})
  }, [])
  return people
}
