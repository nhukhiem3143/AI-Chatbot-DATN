import { NavLink, Link } from "react-router-dom";
import { Bot, X, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useUnread } from "../../context/UnreadContext";
import { menus, sidebarTitle } from "./menus";
import logo from "../../assets/icons/logo-side.png";

// Import 3 ảnh đại diện mẫu cho 3 role (Bạn có thể thay thế đường dẫn ảnh thực tế của bạn ở đây)
// import adminAvatarImg from "../../assets/icons/admin.png";
// import advisorAvatarImg from "../../assets/icons/co-van.png";
// import studentAvatarImg from "../../assets/icons/sinh-vien.png";

import "./SidebarLogo.css";

// Bản đồ ánh xạ ảnh đại diện theo role
// const roleAvatars: Record<string, string> = {
//   admin: adminAvatarImg,
//   advisor: advisorAvatarImg,
//   student: studentAvatarImg,
// };

interface Props {
  open: boolean;
  onClose: () => void;
  collapsed: boolean;
  onToggle: () => void;
}

export default function Sidebar({ open, onClose, collapsed, onToggle }: Props) {
  const { user } = useAuth();
  const { count: unread } = useUnread();
  if (!user) return null;
  const groups = menus[user.role];
  // const initials = user.name.split(" ").slice(-1)[0]?.[0] ?? "U";
  const toggleLabel = collapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên";

  // Mục menu hiển thị số tin chưa đọc
  const unreadRoute =
    user.role === "advisor"
      ? "/advisor"
      : user.role === "student"
        ? "/student/advisor"
        : null;

  // Ưu tiên ảnh cá nhân của user, nếu không có thì lấy ảnh theo role, cuối cùng fallback về chữ cái
  // const userAvatarUrl =
  //   (user as any).avatar || (user as any).image || roleAvatars[user.role];

  return (
    <>
      <div
        className={`sidebar-overlay ${open ? "show" : ""}`}
        onClick={onClose}
      />
      <aside
        className={`sidebar ${open ? "open" : ""} ${collapsed ? "collapsed" : ""}`}
      >
        <div className="sidebar-head">
          <div className="sidebar-brand">
            <div className="sidebar-logo-wrapper">
              <img
                className="sidebar-logo"
                src={logo}
                alt="Logo TNUT"
                decoding="async"
              />
            </div>
            <b>{sidebarTitle[user.role]}</b>
          </div>
          <button
            className="btn-icon sidebar-toggle"
            onClick={onToggle}
            aria-label={toggleLabel}
            aria-expanded={!collapsed}
            title={toggleLabel}
          >
            {collapsed ? (
              <PanelLeftOpen size={20} />
            ) : (
              <PanelLeftClose size={20} />
            )}
          </button>
          <button
            className="btn-icon sidebar-close"
            onClick={onClose}
            aria-label="Đóng menu"
          >
            <X size={20} />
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
                  className={({ isActive }) =>
                    `sidebar-link ${isActive ? "active" : ""}`
                  }
                >
                  <it.icon size={20} />
                  <span className="sidebar-label">{it.label}</span>
                  {it.badge && <em className="sidebar-badge">{it.badge}</em>}
                  {it.to === unreadRoute && unread > 0 && (
                    <em className="sidebar-badge sidebar-badge-unread">
                      {unread > 99 ? "99+" : unread}
                    </em>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        {user.role === "student" && (
          <Link to="/student/chat" className="sidebar-promo" onClick={onClose}>
            <span className="promo-icon">
              <Bot size={22} />
            </span>
            <b>Cần hỗ trợ nhanh?</b>
            <small>Hỏi trợ lý học vụ về điểm, lịch thi, học phí.</small>
          </Link>
        )}

        {/* <div
          className="sidebar-user"
          title={
            collapsed ? `${user.name} · ${roleLabel[user.role]}` : undefined
          }
        >
          {userAvatarUrl ? (
            <img
              src={userAvatarUrl}
              alt={user.name}
              className="sidebar-user-avatar-img"
            />
          ) : (
            <span className="avatar">{initials}</span>
          )}
          <div className="sidebar-user-meta">
            <b>{user.name}</b>
            <small>{roleLabel[user.role]}</small>
          </div>
        </div> */}
      </aside>
    </>
  );
}
