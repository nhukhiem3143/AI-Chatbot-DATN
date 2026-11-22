import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate, useLocation } from "react-router-dom";
import {
  Bell,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { createPortal } from "react-dom";
import { useAuth } from "../../context/AuthContext";
import { useUnread } from "../../context/UnreadContext";
import { roleHome, roleLabel } from "./menus";
import { SITE } from "../../config";
import logo from "../../assets/icons/logo-tnut.png";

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
  const location = useLocation();
  const { count: unread, items } = useUnread();

  const [open, setOpen] = useState(false); // dropdown user
  const [bellOpen, setBellOpen] = useState(false); // khung tin nhắn mới
  const [mobileOpen, setMobileOpen] = useState(false); // menu mobile

  const [pos, setPos] = useState({ top: 0, right: 0 }); // vị trí dropdown user
  const [bellPos, setBellPos] = useState({ top: 0, right: 0 }); // vị trí dropdown chuông
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 560);

  const ref = useRef<HTMLDivElement>(null); // vùng nút user
  const dropdownRef = useRef<HTMLDivElement>(null); // dropdown user (portal)
  const bellRef = useRef<HTMLDivElement>(null); // vùng chuông
  const bellDropdownRef = useRef<HTMLDivElement>(null); // dropdown chuông (portal)

  // Lắng nghe resize để xử lý giao diện mobile
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 560);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Tính vị trí dropdown user
  const updatePos = () => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    setPos({
      top: rect.bottom + 8,
      right: window.innerWidth - rect.right,
    });
  };

  // Tính vị trí dropdown chuông
  const updateBellPos = () => {
    if (!bellRef.current) return;
    const rect = bellRef.current.getBoundingClientRect();
    setBellPos({
      top: rect.bottom + 8,
      right: window.innerWidth - rect.right,
    });
  };

  // Đóng dropdown khi click ra ngoài
  useEffect(() => {
    const close = (e: MouseEvent) => {
      const target = e.target as Node;

      // Kiểm tra user dropdown
      const insideTrigger = ref.current?.contains(target);
      const insideDropdown = dropdownRef.current?.contains(target);
      if (!insideTrigger && !insideDropdown) setOpen(false);

      // Kiểm tra bell dropdown
      const insideBellTrigger = bellRef.current?.contains(target);
      const insideBellDropdown = bellDropdownRef.current?.contains(target);
      if (!insideBellTrigger && !insideBellDropdown) setBellOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  // Cập nhật vị trí và phím tắt cho User Dropdown
  useEffect(() => {
    if (!open) return;
    updatePos();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("resize", updatePos);
    window.addEventListener("scroll", updatePos, true);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", updatePos);
      window.removeEventListener("scroll", updatePos, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Cập nhật vị trí và phím tắt cho Bell Dropdown
  useEffect(() => {
    if (!bellOpen) return;
    updateBellPos();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBellOpen(false);
    };
    window.addEventListener("resize", updateBellPos);
    window.addEventListener("scroll", updateBellPos, true);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", updateBellPos);
      window.removeEventListener("scroll", updateBellPos, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [bellOpen]);

  // Đóng menu khi chuyển trang
  useEffect(() => {
    setMobileOpen(false);
    setOpen(false);
    setBellOpen(false);
  }, [location.pathname, location.hash]);

  const initials = user?.name.split(" ").slice(-1)[0]?.[0] ?? "U";
  const userAvatarUrl = user
    ? (user as any).avatar || (user as any).image || roleAvatars[user.role]
    : null;

  return (
    <header className="header">
      <div
        className={`header-inner ${variant === "public" ? "container" : ""}`}
      >
        {/* NÚT 3 GẠCH */}
        {(variant === "app" || variant === "public") && (
          <button
            className="btn-icon header-menu"
            onClick={() => {
              if (variant === "app" && onMenuClick) {
                onMenuClick();
              } else {
                setMobileOpen(!mobileOpen);
              }
            }}
            aria-label="Mở menu"
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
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

        {/* MENU NGANG (Desktop) */}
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
              <div className="bell-wrap" ref={bellRef}>
                <button
                  className="btn-icon header-bell"
                  aria-label={unread > 0 ? "Có tin nhắn mới" : "Thông báo"}
                  aria-expanded={bellOpen}
                  onClick={() => setBellOpen((o) => !o)}
                >
                  <Bell size={18} />
                  {unread > 0 && <i className="dot" />}
                </button>

                {/* SỬ DỤNG PORTAL CHO BELL DROPDOWN */}
                {bellOpen &&
                  createPortal(
                    <div
                      className="bell-pop"
                      ref={bellDropdownRef}
                      style={
                        isMobile
                          ? {
                              position: "fixed",
                              top: "calc(var(--header-h) + 6px)",
                              left: 8,
                              right: 8,
                              width: "auto",
                              zIndex: 99999,
                            }
                          : {
                              position: "fixed",
                              top: bellPos.top,
                              right: bellPos.right,
                              zIndex: 99999,
                            }
                      }
                    >
                      <div className="bell-pop-head">Tin nhắn mới</div>
                      {items.length === 0 ? (
                        <div className="bell-empty">Không có tin nhắn mới</div>
                      ) : (
                        items.map((it) => (
                          <button
                            key={it.key}
                            className="bell-item"
                            onClick={() => {
                              setBellOpen(false);
                              navigate(it.to);
                            }}
                          >
                            <span className="bell-avatar">
                              {it.name
                                .trim()
                                .split(" ")
                                .slice(-1)[0]?.[0]
                                ?.toUpperCase() ?? "?"}
                            </span>
                            <span className="bell-main">
                              <b>{it.name}</b>
                              <small>{it.preview}</small>
                            </span>
                            <em className="bell-badge">
                              {it.unread > 99 ? "99+" : it.unread}
                            </em>
                          </button>
                        ))
                      )}
                    </div>,
                    document.body,
                  )}
              </div>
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

              {open &&
                createPortal(
                  <div
                    className="dropdown"
                    ref={dropdownRef}
                    style={{
                      position: "fixed",
                      top: pos.top,
                      right: pos.right,
                      zIndex: 99999,
                    }}
                  >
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
                  </div>,
                  document.body,
                )}
            </div>
          </>
        ) : (
          <Link to="/login" className="btn btn-primary">
            Đăng nhập
          </Link>
        )}
      </div>

      {/* MENU XỔ XUỐNG TRÊN MOBILE (chỉ Public) */}
      {variant === "public" && mobileOpen && (
        <div className="mobile-nav-dropdown">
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
        </div>
      )}
    </header>
  );
}
