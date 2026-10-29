import { Link, useLocation } from 'react-router-dom'
import { Hammer } from 'lucide-react'
import { findMenuLabel } from '../components/Layout/menus'
import { useAuth } from '../context/AuthContext'
import { roleHome } from '../components/Layout/menus'

/** Trang giữ chỗ cho các mục menu chưa xây dựng. */
export default function PlaceholderPage() {
  const { pathname } = useLocation()
  const { user } = useAuth()
  return (
    <div className="page">
      <div className="placeholder">
        <span className="placeholder-ico"><Hammer size={28} /></span>
        <h1>{findMenuLabel(pathname) ?? 'Tính năng'}</h1>
        <p>Mục này đang được phát triển và sẽ sớm ra mắt.</p>
        {user && <Link to={roleHome[user.role]} className="btn btn-primary">Về trang chính</Link>}
      </div>
    </div>
  )
}
