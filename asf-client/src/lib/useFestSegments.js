import { useEffect, useMemo, useState } from 'react'
import { SEGMENTS } from '../data/events.js'
import { getSegments } from './api.js'
import { mergeSegments } from './mergeSegments.js'

/*
  Segments and events for the public pages (home orbit, Segments page).
  Shows data/events.js straight away, then merges in the API answer when it arrives.
  One shared request, kept for a minute, so moving between pages does not refetch.
*/
let cached = null
let stamp = 0
let inflight = null

function load() {
  if (cached && Date.now() - stamp < 60000) return Promise.resolve(cached)
  if (!inflight) {
    inflight = getSegments()
      .then((r) => { cached = r.data || []; stamp = Date.now(); return cached })
      .finally(() => { inflight = null })
  }
  return inflight
}

export default function useFestSegments() {
  const [api, setApi] = useState(cached)
  const [loaded, setLoaded] = useState(Boolean(cached))
  useEffect(() => {
    let on = true
    load()
      .then((d) => { if (on) setApi(d) })
      .catch(() => {})
      .finally(() => { if (on) setLoaded(true) })
    return () => { on = false }
  }, [])
  const segments = useMemo(() => mergeSegments(SEGMENTS, api), [api])
  const count = useMemo(() => segments.reduce((n, s) => n + s.events.length, 0), [segments])
  return { segments, count, loaded }
}
