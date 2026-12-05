import { createContext, useContext, useEffect, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { auth } from './firebase.js'
import { getMe } from './api.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [firebaseUser, setFirebaseUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [profileError, setProfileError] = useState('')
  const [loading, setLoading] = useState(true)

  async function loadProfile(user) {
    if (!user) { setProfile(null); setProfileError(''); return }
    try { setProfile((await getMe()).data); setProfileError('') }
    catch (e) { setProfile(null); setProfileError(e.status === 404 ? '' : e.message) }
  }

  useEffect(() => onAuthStateChanged(auth, async (user) => {
    if (user) setLoading(true)
      console.log(user)
    setFirebaseUser(user)
    await loadProfile(user)
    setLoading(false)
  }), [])

  const refreshProfile = () => loadProfile(auth.currentUser)
  const logout = () => signOut(auth)
  const needsProfile = Boolean(firebaseUser) && !profile && !profileError

  return (
    <AuthContext.Provider value={{ firebaseUser, profile, loading, profileError, needsProfile, refreshProfile, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
