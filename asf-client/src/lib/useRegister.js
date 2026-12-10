import { useNavigate } from 'react-router-dom'
import { useAuth } from './AuthContext.jsx'
import { setPending } from './pending.js'

/* Returns the click handler for "Register for this event": remember the event, then go to sign up or the dashboard. */
export default function useRegister(live) {
  const navigate = useNavigate()
  const { firebaseUser } = useAuth()
  return () => {
    if (!live) return
    setPending(live._id)
    navigate(firebaseUser ? '/dashboard' : '/signup')
  }
}
