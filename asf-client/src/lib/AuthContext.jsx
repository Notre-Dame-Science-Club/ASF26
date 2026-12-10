import { createContext, useContext, useEffect, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { auth } from './firebase.js'
import { getMe, getMyPortals } from './api.js'

const AuthContext = createContext(null)

/*
  firebaseUser   the Google account (Firebase Auth is the only sign-in)
  profile        the PARTICIPANT profile (null until the person creates one). Unchanged since Step 0.
  memberships    which areas this account can open, from GET /api/me/portals:
                 { participant: boolean, crdr: {status, code, type} | null, club: {...} | null, admin: 'super' | 'editor' | 'viewer' | null }
                 null while signed out, while loading, or if the request failed (membershipsError says so)
  Access to the CR/DR and club dashboards comes from memberships, never from the participant profile.
*/
export function AuthProvider({ children }) {
  const [firebaseUser, setFirebaseUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [profileError, setProfileError] = useState('')
  const [loading, setLoading] = useState(true)
  const [memberships, setMemberships] = useState(null)
  const [membershipsLoading, setMembershipsLoading] = useState(false)
  const [membershipsError, setMembershipsError] = useState('')

  async function loadProfile(user) {
    if (!user) { setProfile(null); setProfileError(''); return }
    try { setProfile((await getMe()).data); setProfileError('') }
    catch (e) { setProfile(null); setProfileError(e.status === 404 ? '' : e.message) }
  }

  async function loadMemberships(user) {
    if (!user) { setMemberships(null); setMembershipsError(''); setMembershipsLoading(false); return }
    setMembershipsLoading(true)
    try { setMemberships((await getMyPortals()).data); setMembershipsError('') }
    catch (e) { setMemberships(null); setMembershipsError(e.message) }
    finally { setMembershipsLoading(false) }
  }

  useEffect(() => onAuthStateChanged(auth, async (user) => {
    if (user) { setLoading(true); setMembershipsLoading(true) }
    setFirebaseUser(user)
    // Two independent requests. The participant flow only waits for the profile, as before.
    loadMemberships(user)
    await loadProfile(user)
    setLoading(false)
  }), [])

  const refreshProfile = async () => { await loadProfile(auth.currentUser); loadMemberships(auth.currentUser) }
  const refreshMemberships = () => loadMemberships(auth.currentUser)
  const logout = () => signOut(auth)
  const needsProfile = Boolean(firebaseUser) && !profile && !profileError

  return (
    <AuthContext.Provider value={{ firebaseUser, profile, loading, profileError, needsProfile, refreshProfile, logout, memberships, membershipsLoading, membershipsError, refreshMemberships }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
