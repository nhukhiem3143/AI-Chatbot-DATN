import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Bell, ChevronDown, GraduationCap, LayoutDashboard, LogOut, Menu } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { roleHome, roleLabel } from './menus'
import { SITE } from '../../config'

interface Props {
  variant: 'public' | 'app'
  onMenuClick?: () => void
}

const publicLinks = [
  { to: '/about', label: 'Giới thiệu', router: true },
  { to: '/#tuyen-sinh', label: 'Tuyển sinh', router: false },
  { to: '/#dao-tao', label: 'Đào tạo từ xa', router: false },
  { to: '/contact', label: 'Liên hệ', router: true },
]

export default function Header({ variant, onMenuClick }: Props) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const initials = user?.name.split(' ').slice(-1)[0]?.[0] ?? 'U'

  return (
    <header className="header">
      <div className={`header-inner ${variant === 'public' ? 'container' : ''}`}>
        {variant === 'app' && (
          <button className="btn-icon header-menu" onClick={onMenuClick} aria-label="Mở menu">
            <Menu size={20} />
          </button>
        )}

        <Link to="/" className="brand">
          <span className="brand-mark"><GraduationCap size={20} /></span>
          <span className="brand-text">
            <b>{SITE.shortName}</b>
            <small>{variant === 'public' ? SITE.program : 'Chatbot hỗ trợ sinh viên'}</small>
          </span>
        </Link>

        {variant === 'public' && (
          <nav className="header-nav">
            {publicLinks.map((l) =>
              l.router ? (
                <NavLink key={l.to} to={l.to} className={({ isActive }) => (isActive ? 'active' : '')}>
                  {l.label}
                </NavLink>
              ) : (
                <Link key={l.to} to={l.to}>{l.label}</Link>
              ),
            )}
          </nav>
        )}

        <div className="header-spacer" />

        {user ? (
          <>
            {variant === 'app' && (
              <button className="btn-icon header-bell" aria-label="Thông báo">
                <Bell size={18} />
                <i className="dot" />
              </button>
            )}
            <div className="user-menu" ref={ref}>
              <button className="user-trigger" onClick={() => setOpen((o) => !o)}>
                <span className="avatar">{initials}</span>
                <span className="user-meta">
                  <b>{user.name}</b>
                  <small>{roleLabel[user.role]}</small>
                </span>
                <ChevronDown size={16} />
              </button>
              {open && (
                <div className="dropdown">
                  <button onClick={() => { setOpen(false); navigate(roleHome[user.role]) }}>
                    <LayoutDashboard size={16} /> Trang làm việc
                  </button>
                  <button
                    className="danger"
                    onClick={() => { setOpen(false); logout(); navigate('/') }}
                  >
                    <LogOut size={16} /> Đăng xuất
                  </button>
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            <Link to="/register" className="btn btn-ghost header-register">Đăng ký</Link>
            <Link to="/login" className="btn btn-primary">Đăng nhập</Link>
          </>
        )}
      </div>
    </header>
  )
}
