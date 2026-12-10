import { Navigate } from 'react-router-dom'
import { useAuth } from '../lib/AuthContext.jsx'

export default function ProtectedRoute({ children }) {
  const { firebaseUser, loading, profileError, needsProfile, refreshProfile } = useAuth()
  if (loading) return <section className="wrap narrow"><p className="panel muted">Loading</p></section>
  if (!firebaseUser) return <Navigate to="/login" replace />
  if (needsProfile) return <Navigate to="/setup" replace />
  if (profileError) return (
    <section className="wrap panel narrow">
      <p className="err" role="alert">{profileError}</p>
      <div className="row"><button className="btn" onClick={refreshProfile}>Retry</button></div>
    </section>
  )
  return children
}
