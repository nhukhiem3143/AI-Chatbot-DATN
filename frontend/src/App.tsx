import { Navigate, Route, Routes } from 'react-router-dom'
import PublicLayout from './components/Layout/PublicLayout'
import AppLayout from './components/Layout/AppLayout'
import ProtectedRoute from './components/ProtectedRoute'
import HomePage from './pages/home/HomePage'
import AboutPage from './pages/AboutPage'
import ContactPage from './pages/ContactPage'
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import StudentPortal from './pages/student/StudentPortal'
import ChatPage from './pages/bot/ChatPage'
import AdvisorInbox from './pages/advisor/AdvisorInbox'
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminPage from './pages/admin/AdminPage'
import QuanLyDiem from './pages/admin/QuanLyDiem'
import BotConfigPage from './pages/admin/BotConfigPage' // <-- 1. THÊM DÒNG IMPORT NÀY
import PlaceholderPage from './pages/PlaceholderPage'
import './App.css'

export default function App() {
  return (
    <Routes>
      {/* Trang công khai: Header + Footer + bong bóng chat */}
      <Route element={<PublicLayout />}>
        <Route index element={<HomePage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="contact" element={<ContactPage />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
      </Route>

      {/* Sinh viên */}
      <Route element={<ProtectedRoute roles={['student']} />}>
        <Route path="student" element={<AppLayout />}>
          <Route index element={<StudentPortal />} />
          <Route path="chat" element={<ChatPage />} />
          <Route path="*" element={<PlaceholderPage />} />
        </Route>
      </Route>

      {/* Cố vấn */}
      <Route element={<ProtectedRoute roles={['advisor']} />}>
        <Route path="advisor" element={<AppLayout />}>
          <Route index element={<AdvisorInbox />} />
          <Route path="*" element={<PlaceholderPage />} />
        </Route>
      </Route>

      {/* Quản trị */}
      <Route element={<ProtectedRoute roles={['admin']} />}>
        <Route path="admin" element={<AppLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="docs" element={<AdminPage />} />
          <Route path="grades" element={<QuanLyDiem />} />
          
          {/* 2. THÊM DÒNG ROUTE NÀY (Phải đặt TRÊN dòng path="*") */}
          <Route path="settings" element={<BotConfigPage />} /> 
          
          <Route path="test-bot" element={<ChatPage testMode />} />
          <Route path="*" element={<PlaceholderPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}