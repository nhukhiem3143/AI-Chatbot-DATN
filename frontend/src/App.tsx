import { Navigate, Route, Routes } from "react-router-dom";
import PublicLayout from "./components/Layout/PublicLayout";
import AppLayout from "./components/Layout/AppLayout";
import ProtectedRoute from "./components/ProtectedRoute";
import HomePage from "./pages/home/HomePage";
import AboutPage from "./pages/AboutPage";
import ContactPage from "./pages/ContactPage";
import Login from "./pages/auth/Login";
import StudentOverview from "./pages/student/StudentOverview";
import StudentProfile from "./pages/student/StudentProfile";
// import StudentGrades from "./pages/student/StudentGrades";
import StudentProgress from "./pages/student/StudentProgress";
import StudentRegister from "./pages/student/StudentRegister";
import StudentExams from "./pages/student/StudentExams";
import StudentTuition from "./pages/student/StudentTuition";
import ChatPage from "./pages/bot/ChatPage";
import AdvisorChat from "./pages/advisor/AdvisorChat";
import StudentAdvisor from "./pages/student/StudentAdvisor";
import AdvisorStudents from "./pages/advisor/AdvisorStudents";
import AdvisorReports from "./pages/advisor/AdvisorReports";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminPage from "./pages/admin/AdminPage";
import { ChatProvider } from "./context/ChatContext";
import BotConfigPage from "./pages/admin/BotConfigPage";
import PlaceholderPage from "./pages/PlaceholderPage";
import TestRagPage from "./pages/admin/TestRagPage";
import TestSqlPage from "./pages/admin/TestSqlPage";
import EvaluatePage from "./pages/admin/EvaluatePage";
import AdminStudentsPage from "./pages/admin/AdminStudentsPage";
import AdminUsersPage from "./pages/admin/AdminUsersPage";
import AdminLogsPage from "./pages/admin/AdminLogsPage";
import AdminFeedbackPage from './pages/admin/AdminFeedbackPage'
import "./App.css";

export default function App() {
  return (
    <ChatProvider>
      <Routes>
        {/* 1. Trang công khai */}
        <Route element={<PublicLayout />}>
          <Route index element={<HomePage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="contact" element={<ContactPage />} />
          <Route path="login" element={<Login />} />
        </Route>

        {/* 2. Sinh viên */}
        <Route element={<ProtectedRoute roles={["student"]} />}>
          <Route path="student" element={<AppLayout />}>
            <Route index element={<StudentOverview />} />
            <Route path="profile" element={<StudentProfile />} />
            {/* <Route path="grades" element={<StudentGrades />} /> */}
            <Route path="progress" element={<StudentProgress />} />
            <Route path="register" element={<StudentRegister />} />
            <Route path="exams" element={<StudentExams />} />
            <Route path="tuition" element={<StudentTuition />} />
            <Route path="chat" element={<ChatPage />} />
            <Route path="advisor" element={<StudentAdvisor />} />
            <Route path="*" element={<PlaceholderPage />} />
          </Route>
        </Route>

        {/* 3. Cố vấn */}
        <Route element={<ProtectedRoute roles={["advisor"]} />}>
          <Route path="advisor" element={<AppLayout />}>
            <Route index element={<AdvisorChat />} />
            <Route path="students" element={<AdvisorStudents />} />
            <Route path="reports" element={<AdvisorReports />} />
            <Route path="*" element={<PlaceholderPage />} />
          </Route>
        </Route>

        {/* 4. Quản trị */}
        <Route element={<ProtectedRoute roles={["admin"]} />}>
          <Route path="admin" element={<AppLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="docs" element={<AdminPage />} />
            <Route path="settings" element={<BotConfigPage />} />
            <Route path="test-bot" element={<ChatPage testMode />} />
            <Route path="/admin/test-rag" element={<TestRagPage />} />
            <Route path="test-sql" element={<TestSqlPage />} />
            <Route path="/admin/feedbacks" element={<AdminFeedbackPage />} />
            <Route path="evaluate" element={<EvaluatePage />} />
            <Route path="students" element={<AdminStudentsPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="logs" element={<AdminLogsPage />} />
            <Route path="*" element={<PlaceholderPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </ChatProvider>
  );
}
