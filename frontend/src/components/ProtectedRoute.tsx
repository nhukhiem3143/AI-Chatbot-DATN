import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { roleHome } from './Layout/menus'
import type { UserRole } from '../types'

export default function ProtectedRoute({ roles }: { roles?: UserRole[] }) {
  const { user } = useAuth()
  const location = useLocation()

  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (roles && !roles.includes(user.role)) return <Navigate to={roleHome[user.role]} replace />
  return <Outlet />
}
