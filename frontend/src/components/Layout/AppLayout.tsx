import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Header from './Header'
import Sidebar from './Sidebar'
import Footer from './Footer'
import ChatWidget from '../Chat/ChatWidget'
import { useAuth } from '../../context/AuthContext'

const COLLAPSE_KEY = 'tnut.sidebar.collapsed'

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === '1'
  } catch {
    return false
  }
}

/** Khung cho các trang sau đăng nhập: Header + Sidebar + nội dung + Footer. */
export default function AppLayout() {
  // `open`: menu trượt trên mobile. `collapsed`: thu gọn sidebar trên desktop (nhớ lại qua localStorage).
  const [open, setOpen] = useState(false)
  const [collapsed, setCollapsed] = useState<boolean>(readCollapsed)
  const { pathname } = useLocation()
  const { user } = useAuth()

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [pathname])

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0')
    } catch {
      /* bỏ qua nếu trình duyệt chặn localStorage */
    }
  }, [collapsed])

  // Trang chat lớn đã có khung chat riêng, không cần bong bóng chat nổi
  const hideWidget = pathname.endsWith('/chat') || pathname.endsWith('/test-bot') || user?.role === 'advisor'

  return (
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
          <Footer compact />
        </div>
      </div>
      {!hideWidget && user && <ChatWidget role={user.role} />}
    </div>
  )
}