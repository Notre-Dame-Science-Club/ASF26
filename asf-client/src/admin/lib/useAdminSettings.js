import { useCallback, useEffect, useState } from 'react'
import useAdminApi from './useAdminApi.js'
import { publicRequest } from './adminApi.js'
import { readSettings, readPublicPortals } from './adminSettings.js'

/* Loads admin settings (stored values) and, best effort, what the public /api/portals says right now. */
export default function useAdminSettings() {
  const api = useAdminApi()
  const [settings, setSettings] = useState(null)
  const [publicStates, setPublicStates] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setSettings(readSettings(await api.get('/api/admin/settings')))
      setError('')
    } catch (e) { setError(e.message) }
    try { setPublicStates(readPublicPortals(await publicRequest('/api/portals', { fresh: true }))) }
    catch { setPublicStates(null) }
    setLoading(false)
  }, [api])

  useEffect(() => { load() }, [load])
  return { settings, setSettings, publicStates, error, loading, reload: load }
}
