# TNUT Chatbot – Cấu trúc Frontend và chức năng từng file

Ký hiệu ⚡ = file nối với BE.

## 1. Gốc dự án

| File | Chức năng |
|---|---|
| `docker-compose.yml` (ngoài `frontend/`) | Compose của bạn, thêm service `frontend` và CORS cho ai-service |
| `Dockerfile` | Build Vite, rồi chạy bằng nginx |
| ⚡ `nginx.conf` | Chuyển `/api/*` sang ai-service (tắt buffer để stream). Thêm route auth, admin tại đây |
| ⚡ `.env.example` | `VITE_AI_URL`, `VITE_CHAT_MOCK`, `VITE_USE_MOCK`, `VITE_PROXY_TARGET` |
| ⚡ `vite.config.ts` | Cấu hình build, proxy `/api` khi `npm run dev` |
| `package.json`, `package-lock.json` | Thư viện (React, Router, Recharts, lucide, react-markdown) |
| `tsconfig*.json`, `eslint.config.js` | Cấu hình TypeScript, lint |
| `index.html`, `public/favicon.svg` | Trang gốc, biểu tượng |
| `.dockerignore`, `.gitignore`, `README.md` | Phụ trợ |

## 2. `src/` lõi

| File | Chức năng |
|---|---|
| `main.tsx` | Điểm khởi chạy, nạp CSS (index.css trước App.css) |
| `App.tsx` | Khai báo toàn bộ route, phân quyền theo vai trò |
| `index.css` | Biến màu, font, nút, form dùng chung |
| `App.css` | CSS khung ứng dụng: header, sidebar, footer |
| ⚡ `config.ts` | Tên site, địa chỉ ai-service (`AI_URL`), cờ mock chat |
| `types/index.ts` | Kiểu dữ liệu: User, Message, DocItem, Ticket, StudentGrade… |
| `utils/grade.ts` | Quy đổi điểm số sang điểm chữ, xếp loại |

## 3. `context/`, `hooks/`, `services/`

| File | Chức năng |
|---|---|
| ⚡ `context/AuthContext.tsx` | Đăng nhập, đăng ký, đăng xuất, lưu token và user |
| `context/demoAccounts.ts` | 3 tài khoản mẫu (sv, covan, admin / 123456) khi chưa có BE |
| `components/ProtectedRoute.tsx` | Chặn route theo vai trò |
| ⚡ `hooks/useChat.ts` | Logic chat: gửi, nhận stream, lịch sử, lỗi, nút đăng nhập |
| ⚡ `hooks/useAdmin.ts` | Lấy dữ liệu dashboard, tài liệu, điểm, ticket |
| ⚡ `services/apiClient.ts` | Gọi API chung (gắn token), `withFallback` chuyển giữa mock và thật |
| ⚡ `services/chatService.ts` | `POST /api/chat` dạng stream, escalate, feedback |
| ⚡ `services/adminService.ts` | API admin: dashboard, tài liệu, điểm, ticket cố vấn |
| `services/mockData.ts` | Dữ liệu mẫu cho các trang |

## 4. `components/`

| File | Chức năng |
|---|---|
| `Layout/AppLayout.tsx` | Khung sau đăng nhập, quản lý thu gọn sidebar |
| `Layout/PublicLayout.tsx` | Khung trang khách |
| `Layout/Header.tsx`, `Footer.tsx` | Đầu trang, chân trang |
| `Layout/Sidebar.tsx` | Sidebar dùng chung cho 3 vai trò |
| `Layout/menus.ts` | Menu của từng vai trò (sinh viên, cố vấn, admin) |
| `Chat/ChatWidget.tsx` | Bong bóng chat nổi |
| `Chat/MessageBubble.tsx` | Hiển thị tin nhắn |
| `Chat/Markdown.tsx` | Hiển thị bảng, danh sách trong câu trả lời |
| `Chat/ChatInput.tsx`, `TypingIndicator.tsx`, `DataCards.tsx`, `Chat.css` | Ô nhập, hiệu ứng đang gõ, thẻ dữ liệu, kiểu dáng |
| `Charts/ChartCard.tsx`, `StatCard.tsx`, `chartTheme.ts` | Khung biểu đồ, thẻ số liệu, màu biểu đồ |

## 5. `pages/`

| File | Chức năng |
|---|---|
| `home/HomePage` | Trang chủ cho khách |
| `AboutPage`, `ContactPage`, `PlaceholderPage` | Giới thiệu, liên hệ, trang tạm cho mục chưa làm (Cấu hình bot) |
| `auth/Login`, `Register`, `Auth.css` | Đăng nhập, đăng ký |
| `student/StudentPortal` | Cổng sinh viên (điểm, tiến độ, lịch thi) |
| ⚡ `bot/ChatPage`, `FileUploader` | Trang chat lớn, đính kèm file |
| `advisor/AdvisorInbox` | Hộp thư cố vấn |
| `admin/AdminDashboard` | Biểu đồ thống kê |
| ⚡ `admin/AdminPage` | Quản lý tài liệu RAG (upload, reindex, xóa) |
| ⚡ `admin/QuanLyDiem` | Quản lý điểm |

## 6. Nối BE: sửa file nào

| Chức năng | File FE cần sửa |
|---|---|
| Chat | `config.ts`, `chatService.ts`, `useChat.ts` |
| Đăng nhập | `AuthContext.tsx`, `apiClient.ts` |
| Tài liệu, điểm, ticket, dashboard | `adminService.ts`, `useAdmin.ts`, `types/index.ts` |
| Cấu hình bot (chưa có) | thay `PlaceholderPage` bằng trang mới, thêm vào `App.tsx`, `menus.ts` |
| Chuyển tiếp | `nginx.conf`, `vite.config.ts`, `.env.example` |

## 7. BE cần sửa theo chức năng

| Chức năng | File BE |
|---|---|
| RAG | `rag-service/input/*.md`, `build_db.py`; `ai-service/ai_engine.py`, `bot_config.yml` |
| Intent | `intent-service/config/intents.json`, `responses.json`, `train.py`; `ai-service/main.py` |
| Dữ liệu cá nhân (SQL) | `ai-service/student_api.py`; `data-service/routes/chatbot.js`, `services/studentService.js`, `config/database.js` |
| Đăng nhập | `data-service/routes/auth.js`, `services/authService.js`, `middleware/authMiddleware.js` |
| Upload tài liệu | `data-service/routes/admin.js` (mới, multer); `build_db.py` (index theo file); `ai_engine.py` (nạp lại Chroma) |
| Cấu hình bot | `ai-service/main.py` (`GET/PUT /api/config`), `bot_config.yml` |
| Escalate, feedback, ticket | `data-service/routes/chatbot.js` + bảng lưu ticket, feedback |
| Compose | thêm `data-service`, `mysql`, `redis`; rag-service chạy thường trực, volume chung |
