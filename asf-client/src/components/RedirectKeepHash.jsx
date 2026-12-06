import { Navigate, useLocation } from 'react-router-dom'

/* Old address -> new address, keeping any #anchor. Used for links shared before the site was reorganised. */
export default function RedirectKeepHash({ to }) {
  const { hash } = useLocation()
  return <Navigate to={`${to}${hash}`} replace />
}
