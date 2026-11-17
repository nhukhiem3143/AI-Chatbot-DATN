import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Bell, ChevronDown, LayoutDashboard, LogOut, Menu } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { roleHome, roleLabel } from "./menus";
import { SITE } from "../../config";
import logo from "../../assets/icons/logo-tnut.png";

// Import 3 ảnh đại diện mẫu cho 3 role ở Header
import adminAvatarImg from "../../assets/icons/admin.png";
import advisorAvatarImg from "../../assets/icons/co-van.png";
import studentAvatarImg from "../../assets/icons/sinh-vien.png";

const roleAvatars: Record<string, string> = {
  admin: adminAvatarImg,
  advisor: advisorAvatarImg,
  student: studentAvatarImg,
};

interface Props {
  variant: "public" | "app";
  onMenuClick?: () => void;
}

const publicLinks = [
  { to: "/", label: "Trang chủ", router: true },
  { to: "/about", label: "Giới thiệu", router: true },
  { to: "/#tuyen-sinh", label: "Tuyển sinh", router: false },
  { to: "/#dao-tao", label: "Đào tạo từ xa", router: false },
  { to: "/contact", label: "Liên hệ", router: true },
];

export default function Header({ variant, onMenuClick }: Props) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const initials = user?.name.split(" ").slice(-1)[0]?.[0] ?? "U";
  const userAvatarUrl = user
    ? (user as any).avatar || (user as any).image || roleAvatars[user.role]
    : null;

  return (
    <header className="header">
      <div
        className={`header-inner ${variant === "public" ? "container" : ""}`}
      >
        {variant === "app" && (
          <button
            className="btn-icon header-menu"
            onClick={onMenuClick}
            aria-label="Mở menu"
          >
            <Menu size={20} />
          </button>
        )}

        <Link
          to="/"
          className="brand"
          draggable={false}
          onDragStart={(e) => e.preventDefault()}
        >
          <img
            className="brand-logo"
            src={logo}
            alt="Logo TNUT"
            decoding="async"
            draggable={false}
          />
          <span className="brand-text">
            <b>{SITE.shortName}</b>
            <small>
              {variant === "public" ? SITE.program : "Chatbot hỗ trợ sinh viên"}
            </small>
          </span>
        </Link>

        {variant === "public" && (
          <nav className="header-nav">
            {publicLinks.map((l) =>
              l.router ? (
                <NavLink
                  key={l.to}
                  to={l.to}
                  className={({ isActive }) => (isActive ? "active" : "")}
                >
                  {l.label}
                </NavLink>
              ) : (
                <Link key={l.to} to={l.to}>
                  {l.label}
                </Link>
              ),
            )}
          </nav>
        )}

        <div className="header-spacer" />

        {user ? (
          <>
            {variant === "app" && (
              <button className="btn-icon header-bell" aria-label="Thông báo">
                <Bell size={18} />
                <i className="dot" />
              </button>
            )}
            <div className="user-menu" ref={ref}>
              <button
                className="user-trigger"
                onClick={() => setOpen((o) => !o)}
                draggable={false}
                onDragStart={(e) => e.preventDefault()}
              >
                {userAvatarUrl ? (
                  <img
                    src={userAvatarUrl}
                    alt={user.name}
                    className="header-user-avatar-img"
                    draggable={false}
                    onDragStart={(e) => e.preventDefault()}
                  />
                ) : (
                  <span
                    className="avatar"
                    draggable={false}
                    onDragStart={(e) => e.preventDefault()}
                  >
                    {initials}
                  </span>
                )}
                <span className="user-meta" draggable={false}>
                  <b draggable={false}>{user.name}</b>
                  <small draggable={false}>{roleLabel[user.role]}</small>
                </span>
                <ChevronDown size={16} />
              </button>
              {open && (
                <div className="dropdown">
                  <button
                    onClick={() => {
                      setOpen(false);
                      navigate(roleHome[user.role]);
                    }}
                  >
                    <LayoutDashboard size={16} /> Trang làm việc
                  </button>
                  <button
                    className="danger"
                    onClick={() => {
                      setOpen(false);
                      logout();
                      navigate("/");
                    }}
                  >
                    <LogOut size={16} /> Đăng xuất
                  </button>
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            <Link to="/login" className="btn btn-primary">
              Đăng nhập
            </Link>
          </>
        )}
      </div>
    </header>
  );
}
