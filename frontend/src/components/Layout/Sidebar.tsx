import { NavLink, Link } from 'react-router-dom'
import { Bot, X, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { menus, roleLabel, sidebarTitle } from './menus'

interface Props {
  open: boolean
  onClose: () => void
  /** Thu gọn chỉ còn icon (chỉ áp dụng trên desktop, mobile bỏ qua). */
  collapsed: boolean
  onToggle: () => void
}

export default function Sidebar({ open, onClose, collapsed, onToggle }: Props) {
  const { user } = useAuth()
  if (!user) return null
  const groups = menus[user.role]
  const initials = user.name.split(' ').slice(-1)[0]?.[0] ?? 'U'
  const toggleLabel = collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'

  return (
    <>
      <div className={`sidebar-overlay ${open ? 'show' : ''}`} onClick={onClose} />
      <aside className={`sidebar ${open ? 'open' : ''} ${collapsed ? 'collapsed' : ''}`}>
        <div className="sidebar-head">
          <div className="sidebar-brand">
            <b>TNUT</b>
            <span> · {sidebarTitle[user.role]}</span>
          </div>
          <button
            className="btn-icon sidebar-toggle"
            onClick={onToggle}
            aria-label={toggleLabel}
            aria-expanded={!collapsed}
            title={toggleLabel}
          >
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
          <button className="btn-icon sidebar-close" onClick={onClose} aria-label="Đóng menu">
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {groups.map((g, gi) => (
            <div key={gi} className="sidebar-group">
              {g.title && <div className="sidebar-title">{g.title}</div>}
              {g.items.map((it) => (
                <NavLink
                  key={it.to}
                  to={it.to}
                  end={it.end}
                  onClick={onClose}
                  title={collapsed ? it.label : undefined}
                  aria-label={it.label}
                  className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                >
                  <it.icon size={18} />
                  <span className="sidebar-label">{it.label}</span>
                  {it.badge && <em className="sidebar-badge">{it.badge}</em>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        {user.role === 'student' && (
          <Link to="/student/chat" className="sidebar-promo" onClick={onClose}>
            <span className="promo-icon"><Bot size={20} /></span>
            <b>Cần hỗ trợ nhanh?</b>
            <small>Hỏi trợ lý học vụ về điểm, lịch thi, học phí.</small>
          </Link>
        )}

        <div className="sidebar-user" title={collapsed ? `${user.name} · ${roleLabel[user.role]}` : undefined}>
          <span className="avatar">{initials}</span>
          <div className="sidebar-user-meta">
            <b>{user.name}</b>
            <small>{roleLabel[user.role]}</small>
          </div>
        </div>
      </aside>
    </>
  )
}