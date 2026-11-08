import { Navigate, Route, Routes } from 'react-router-dom'
import PublicLayout from './components/Layout/PublicLayout'
import AppLayout from './components/Layout/AppLayout'
import ProtectedRoute from './components/ProtectedRoute'
import HomePage from './pages/home/HomePage'
import AboutPage from './pages/AboutPage'
import ContactPage from './pages/ContactPage'
import Login from './pages/auth/Login'
import StudentPortal from './pages/student/StudentPortal'
import ChatPage from './pages/bot/ChatPage'
import AdvisorInbox from './pages/advisor/AdvisorInbox'
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminPage from './pages/admin/AdminPage'
import QuanLyDiem from './pages/admin/QuanLyDiem'
import BotConfigPage from './pages/admin/BotConfigPage'
import PlaceholderPage from './pages/PlaceholderPage'
import './App.css'

export default function App() {
  return (
    <Routes>
      {/* 1. Trang công khai: Header + Footer + bong bóng chat */}
      <Route element={<PublicLayout />}>
        <Route index element={<HomePage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="contact" element={<ContactPage />} />
        
        {/* Chỉ giữ lại trang Đăng nhập */}
        <Route path="login" element={<Login />} />
      </Route>

      {/* 2. Sinh viên (Bắt buộc đăng nhập với role 'student') */}
      <Route element={<ProtectedRoute roles={['student']} />}>
        <Route path="student" element={<AppLayout />}>
          <Route index element={<StudentPortal />} />
          <Route path="chat" element={<ChatPage />} />
          <Route path="*" element={<PlaceholderPage />} />
        </Route>
      </Route>

      {/* 3. Cố vấn (Bắt buộc đăng nhập với role 'advisor') */}
      <Route element={<ProtectedRoute roles={['advisor']} />}>
        <Route path="advisor" element={<AppLayout />}>
          <Route index element={<AdvisorInbox />} />
          <Route path="*" element={<PlaceholderPage />} />
        </Route>
      </Route>

      {/* 4. Quản trị (Bắt buộc đăng nhập với role 'admin') */}
      <Route element={<ProtectedRoute roles={['admin']} />}>
        <Route path="admin" element={<AppLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="docs" element={<AdminPage />} />
          <Route path="grades" element={<QuanLyDiem />} />
          <Route path="settings" element={<BotConfigPage />} /> 
          <Route path="test-bot" element={<ChatPage testMode />} />
          <Route path="*" element={<PlaceholderPage />} />
        </Route>
      </Route>

      {/* 5. Nếu gõ sai đường dẫn, tự động đá về trang chủ */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}