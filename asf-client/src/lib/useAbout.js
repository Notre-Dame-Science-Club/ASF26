import { useEffect, useState } from 'react'
import { publicRequest } from './api.js'

/* Saved About content, or null so the page keeps its static fallback. */
export default function useAbout() {
  const [about, setAbout] = useState(null)
  useEffect(() => { publicRequest('/api/about').then((r) => setAbout(r.data || null)).catch(() => {}) }, [])
  return about
}
