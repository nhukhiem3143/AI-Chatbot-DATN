import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Header from "./Header";
import Sidebar from "./Sidebar";
import Footer from "./Footer";
import ChatWidget from "../Chat/ChatWidget";
import { useAuth } from "../../context/AuthContext";
import { UnreadProvider } from "../../context/UnreadContext";

const COLLAPSE_KEY = "tnut.sidebar.collapsed";

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
}

export default function AppLayout() {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(readCollapsed);
  const { pathname } = useLocation();
  const { user } = useAuth();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, collapsed ? "1" : "0");
    } catch {
      /* bỏ qua nếu trình duyệt chặn localStorage */
    }
  }, [collapsed]);

  // Kiểm tra xem có phải trang chat không
  const isChatPage =
    pathname.endsWith("/chat") || pathname.endsWith("/test-bot");

  // Trang chat lớn đã có khung chat riêng, không cần bong bóng chat nổi
  const hideWidget = isChatPage || user?.role === "advisor";

  return (
    <UnreadProvider>
      <div className="app-shell">
        <Header variant="app" onMenuClick={() => setOpen(true)} />
        <div className="app-body">
          <Sidebar
            open={open}
            onClose={() => setOpen(false)}
            collapsed={collapsed}
            onToggle={() => setCollapsed((c) => !c)}
          />
          <div className="app-main">
            <main className="app-content">
              <Outlet />
            </main>

            {/* Ẩn Footer nếu đang ở trang Chat */}
            {!isChatPage && <Footer compact />}
          </div>
        </div>
        {!hideWidget && user && <ChatWidget role={user.role} />}
      </div>
    </UnreadProvider>
  );
}
