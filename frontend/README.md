# TNUT · Chatbot hỗ trợ sinh viên (Frontend)

React + Vite + TypeScript. Chat gọi thẳng **ai-service** (`POST /api/chat`, nhận stream chữ), các phần còn lại (đăng nhập, admin, cố vấn) dùng dữ liệu mẫu cho tới khi có data-service.

## Chạy bằng Docker (khuyến nghị)

Ở thư mục gốc dự án (có `docker-compose.yml`):

```bash
docker compose up -d --build      # lần đầu: xem hướng dẫn đầu file docker-compose.yml
# mở http://localhost:5173
```

`frontend` là nginx phục vụ bản build và chuyển `/api/*` sang `ai-service:8000` (tắt buffer để chữ stream về ngay, không cần CORS).
Lần đầu ai-service tải model ~4GB nên chat sẽ báo "đang khởi động" tới khi container `ai-service` healthy (`docker compose ps`).

Sửa code FE rồi build lại riêng FE: `docker compose up -d --build frontend`.

## Chạy dev (không Docker)

```bash
npm install
npm run dev        # http://localhost:5173, /api -> http://localhost:8000
```

Backend chạy ở cổng khác: đặt `VITE_PROXY_TARGET` trong `.env` (xem `.env.example`).
Chưa có backend, chỉ muốn xem giao diện: `VITE_CHAT_MOCK=true`.

## Chat nối với ai-service ở đâu

| File | Vai trò |
|---|---|
| `src/services/chatService.ts` → `streamChat()` | Gọi `POST /api/chat`, đọc stream bằng `fetch` + `ReadableStream`, lấy header `X-Intent / X-Route / X-Action` |
| `src/hooks/useChat.ts` → `send()` | Dựng `history` (`user`/`assistant`, tối đa 12 tin, bỏ lời chào và tin lỗi), nối chữ dần vào tin nhắn bot, xử lý lỗi, huỷ stream khi rời trang |
| `src/components/Chat/Markdown.tsx` | Hiển thị markdown của LLM (đậm, danh sách, bảng, code) |
| `src/components/Chat/MessageBubble.tsx` | Bong bóng tin nhắn; khi `X-Action: ask_login` hiện nút "Đăng nhập" |
| `src/config.ts` | `AI_URL`, `CHAT_MOCK` |

Body gửi đi: `{ message, logged_in, ma_sv?, history }`. Khách: `logged_in:false`. Đã đăng nhập: `logged_in:true` và `ma_sv` = `user.studentId` (ai-service bỏ qua `ma_sv` khi `ENABLE_STUDENT_API=false`).

Khi bật data-service (tra điểm, lịch thi…), đổi `AI_URL`/proxy sang data-service và gửi kèm JWT trong `streamChat()` (header `Authorization`, token đã lưu ở `localStorage.tnut_token`).

## Biến môi trường (`.env.example`)

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `VITE_AI_URL` | *(trống)* | Trống = gọi cùng origin `/api/chat`. Đặt `http://localhost:8000` để gọi thẳng (cần CORS ở ai-service) |
| `VITE_PROXY_TARGET` | `http://localhost:8000` | Đích proxy của `npm run dev` |
| `VITE_CHAT_MOCK` | `false` | `true` = chat giả lập, không cần backend |
| `VITE_USE_MOCK` | `true` | Đăng nhập/admin/cố vấn dùng dữ liệu mẫu |

Biến `VITE_*` được đóng cứng lúc build; trong Docker truyền qua `build.args` của service `frontend`.

## Tài khoản demo (mật khẩu `123456`)

| Tên đăng nhập | Vai trò | Trang |
|---|---|---|
| `sv` | Sinh viên | `/student`, `/student/chat` |
| `covan` | Cố vấn | `/advisor` |
| `admin` | Quản trị | `/admin`, `/admin/docs`, `/admin/grades`, `/admin/test-bot` |

Khách: `/` (trang chủ + bong bóng chat).

## Chưa nối (ai-service chưa có endpoint)

- Nút "Chuyển cho cố vấn" và "Hữu ích": `escalateToAdvisor()`, `sendFeedback()` trong `chatService.ts` (hiện chỉ cập nhật giao diện).
- Gửi tệp đính kèm trong chat: ai-service chỉ nhận văn bản.
- Lịch sử cuộc trò chuyện lưu phía server, đăng nhập/đăng ký thật, các trang admin/cố vấn.

## Cần cập nhật

- `src/config.ts`: địa chỉ, hotline, email trường (đang để `[...]`).
