import { useMemo } from 'react'
import { useAuth } from '../../lib/AuthContext.jsx'
import { adminRequest } from './adminApi.js'
import { useToast } from '../ui/Toast.jsx'

/*
  The one way admin screens talk to the API.
    const api = useAdminApi()
    api.get('/api/admin/audit', { page: 2 })
    api.patch('/api/admin/portals/crdr', { action: 'close' })
  - Adds the Firebase token (see adminApi.js).
  - 401 after the automatic token refresh: tells the admin and signs out (the gate then shows the login).
  - 403 on a write: shows a toast ("not allowed"). Screens still receive the error and can show it inline.
*/
export default function useAdminApi() {
  const { logout } = useAuth()
  const toast = useToast()
  return useMemo(() => {
    async function call(path, opts) {
      try {
        return await adminRequest(path, opts)
      } catch (e) {
        if (e.status === 401) {
          toast.error('Your session has expired. Please sign in again.')
          logout()
        } else if (e.status === 403 && opts?.method && opts.method !== 'GET') {
          toast.error(e.message || 'You do not have permission to do that.')
        }
        throw e
      }
    }
    return {
      get: (path, query) => call(path, { query }),
      post: (path, body) => call(path, { method: 'POST', body }),
      patch: (path, body) => call(path, { method: 'PATCH', body }),
      del: (path, body) => call(path, { method: 'DELETE', body }),
    }
  }, [logout, toast])
}
