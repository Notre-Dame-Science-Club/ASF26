import { createContext, useContext } from 'react'

/* { email, role: 'super' | 'editor' | 'viewer' } of the signed-in admin, plus easy checks. */
export const AdminContext = createContext(null)
export const useAdmin = () => useContext(AdminContext)
