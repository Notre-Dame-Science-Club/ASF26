import { useEffect, useState } from 'react'
import { getPublicSettings } from './api.js'

/*
  Step 14A: the pass information the public pages need (Full and Limited lines, fee, salesOpen, soldOut, the T-shirt offer text).
  It comes from GET /api/settings/public, which the edge caches for about a minute, so one shared answer is kept here
  for 60 seconds and every component on the page reuses it. It never holds a bKash number (the server never sends one).
*/
const TTL = 60_000
let cache = null
let at = 0
let inflight = null

function fetchInfo() {
  if (inflight) return inflight
  inflight = getPublicSettings()
    .then((r) => {
      const d = r?.data || {}
      cache = { passes: d.passes || null, offer: d.offer || null, paymentMode: d.paymentMode || 'off' }
      at = Date.now()
      return cache
    })
    .catch(() => cache) // keep the last good answer; null on a first failure
    .finally(() => { inflight = null })
  return inflight
}

/* returns { info, loading }. info is null while loading or if the first request failed. */
export default function usePassInfo() {
  const [info, setInfo] = useState(cache)
  const [loading, setLoading] = useState(!cache)
  useEffect(() => {
    let live = true
    if (cache && Date.now() - at < TTL) { setInfo(cache); setLoading(false); return undefined }
    fetchInfo().then((v) => { if (live) { setInfo(v); setLoading(false) } })
    return () => { live = false }
  }, [])
  return { info, loading }
}
