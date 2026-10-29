import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Header from './Header'
import Footer from './Footer'
import ChatWidget from '../Chat/ChatWidget'
import { useAuth } from '../../context/AuthContext'

/** Khung cho các trang công khai: Header + nội dung + Footer + bong bóng chat. */
export default function PublicLayout() {
  const { pathname, hash } = useLocation()
  const { user } = useAuth()
  const isAuthPage = pathname === '/login' || pathname === '/register'

  useEffect(() => {
    if (hash) {
      // đợi trang render xong rồi mới cuộn tới mục
      const t = setTimeout(() => document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' }), 50)
      return () => clearTimeout(t)
    }
    window.scrollTo({ top: 0 })
  }, [pathname, hash])

  return (
    <div className="public-shell">
      <Header variant="public" />
      <main className="public-main">
        <Outlet />
      </main>
      <Footer />
      {!isAuthPage && <ChatWidget role={user?.role ?? 'guest'} defaultOpen={pathname === '/' && window.innerWidth > 900} />}
    </div>
  )
}
