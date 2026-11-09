backend/
├── src/
│ ├── config/
│ │ └── database.js
│ ├── middleware/
│ │ └── authMiddleware.js
│ ├── routes/
│ │ ├── admin.js # API quản lý upload
│ │ ├── auth.js # API đăng nhập
│ │ ├── chatbot.js # API dành cho LLM & quản lý chat
│ │ └── advisor.js # API dành cho Cố vấn
│ └── services/
│ ├── authService.js # Logic đăng nhập
│ ├── chatService.js # Logic lưu trữ chat
│ ├── academicService.js # Tách từ studentService cũ: GPA, điểm, môn nợ, tiến độ
│ ├── tuitionService.js # MỚI: Logic học phí
│ ├── examService.js # MỚI: Logic lịch thi
│ └── advisorService.js # MỚI: Logic hàng đợi cố vấn
├── .env
├── server.js
└── README.md

# 📚 TÀI LIỆU API - HỆ THỐNG CHATBOT TƯ VẤN HỌC TẬP

Tài liệu này cung cấp danh sách toàn bộ các API hiện có của Backend, được chia theo nhóm chức năng để dễ dàng tra cứu và tích hợp.

> **Base URL:** `http://localhost:3000` (hoặc IP server của bạn, ví dụ: `http://192.168.100.50:3000`)
> **Header Xác thực:** Các API có dấu 🔒 yêu cầu gửi kèm Header `Authorization: Bearer <token>`.

---

## 🔐 1. NHÓM XÁC THỰC (`/api/auth`)

| Method | Endpoint                  | Chức năng                           | Body / Query                               |
| :----- | :------------------------ | :---------------------------------- | :----------------------------------------- |
| `POST` | `/api/auth/login`         | Đăng nhập cho Admin / Cố vấn        | `{ "username": "...", "password": "..." }` |
| `POST` | `/api/auth/student/login` | Đăng nhập cho Sinh viên             | `{ "ma_sv": "...", "password": "..." }`    |
| `GET`  | `/api/auth/me` 🔒         | Lấy thông tin Admin/Cố vấn từ Token | Không có                                   |

---

## 🤖 2. NHÓM CHATBOT & DỮ LIỆU SINH VIÊN (`/api/chatbot`)

### 2.1. API Tổng hợp (Dành cho LLM Tool Calling)

| Method | Endpoint                           | Chức năng                                                                                          | Body / Query                                    |
| :----- | :--------------------------------- | :------------------------------------------------------------------------------------------------- | :---------------------------------------------- |
| `POST` | `/api/chatbot/query`               | Gom toàn bộ dữ liệu của SV (Điểm, Học phí, Lịch thi, Cảnh báo...) trả về 1 cục JSON cho LLM xử lý. | `{ "ma_sv": "HN231510604001", "query": "..." }` |
| `GET`  | `/api/chatbot/student/:ma_sv/full` | Lấy TOÀN BỘ thông tin chi tiết của sinh viên (Dùng cho Dashboard).                                 | `ma_sv` trên URL                                |

### 2.2. API Học tập & Điểm số

| Method | Endpoint                                     | Chức năng                                             | Body / Query           |
| :----- | :------------------------------------------- | :---------------------------------------------------- | :--------------------- |
| `GET`  | `/api/chatbot/student/:ma_sv/overview`       | Thông tin tổng quan (GPA, tín chỉ, môn nợ, cảnh báo). | Không có               |
| `GET`  | `/api/chatbot/student/:ma_sv/details`        | Thông tin cá nhân + Ngành + Hệ đào tạo.               | Không có               |
| `GET`  | `/api/chatbot/student/:ma_sv/statistics`     | Thống kê số môn đạt/trượt/đang học.                   | Không có               |
| `GET`  | `/api/chatbot/student/:ma_sv/gpa`            | Lịch sử GPA qua các kỳ.                               | Không có               |
| `GET`  | `/api/chatbot/student/:ma_sv/grades`         | Lịch sử điểm chi tiết.                                | `?hoc_ky=2` (Tuỳ chọn) |
| `GET`  | `/api/chatbot/student/:ma_sv/latest-results` | Kết quả thi lần học cuối cùng.                        | Không có               |

### 2.3. API Môn học & Tiến độ

| Method | Endpoint                                        | Chức năng                                | Body / Query                                   |
| :----- | :---------------------------------------------- | :--------------------------------------- | :--------------------------------------------- |
| `GET`  | `/api/chatbot/student/:ma_sv/debt-courses`      | Danh sách các môn nợ (chưa học/trượt).   | Không có                                       |
| `GET`  | `/api/chatbot/student/:ma_sv/progress`          | Tiến độ học tập (Đã đạt/Đang học/Trượt). | Không có                                       |
| `GET`  | `/api/chatbot/student/:ma_sv/available-courses` | Các môn có thể đăng ký.                  | `?hoc_ky=2` (Tuỳ chọn)                         |
| `GET`  | `/api/chatbot/student/:ma_sv/curriculum`        | Tiến trình chuẩn của CTĐT.               | Không có                                       |
| `GET`  | `/api/chatbot/student/:ma_sv/registrations`     | Lịch sử đăng ký lớp học phần.            | Không có                                       |
| `POST` | `/api/chatbot/student/:ma_sv/suggest`           | Gợi ý môn học kỳ tiếp theo.              | `{ "so_tin_chi": 18, "uu_tien_mon_no": true }` |

### 2.4. API Cảnh báo & Phân tích

| Method | Endpoint                                   | Chức năng                                             | Body / Query |
| :----- | :----------------------------------------- | :---------------------------------------------------- | :----------- |
| `GET`  | `/api/chatbot/student/:ma_sv/warning`      | Lấy mức cảnh báo học vụ.                              | Không có     |
| `GET`  | `/api/chatbot/student/:ma_sv/weak-courses` | Phân tích các môn học yếu.                            | Không có     |
| `GET`  | `/api/chatbot/student/:ma_sv/graduation`   | Dự đoán thời gian tốt nghiệp.                         | Không có     |
| `GET`  | `/api/chatbot/student/:ma_sv/analyze`      | Phân tích tổng hợp (Cảnh báo + Môn yếu + Dự đoán TN). | Không có     |

### 2.5. API Mới: Học phí & Lịch thi

| Method | Endpoint                              | Chức năng                                              | Body / Query |
| :----- | :------------------------------------ | :----------------------------------------------------- | :----------- |
| `GET`  | `/api/chatbot/student/:ma_sv/tuition` | Lấy tình trạng nợ học phí (Đã đóng, Còn nợ, Hạn chót). | Không có     |
| `GET`  | `/api/chatbot/student/:ma_sv/exams`   | Lấy danh sách lịch thi sắp tới.                        | Không có     |

### 2.6. API Tính toán lại (Dành cho Admin)

| Method | Endpoint                                      | Chức năng                           | Body / Query |
| :----- | :-------------------------------------------- | :---------------------------------- | :----------- |
| `POST` | `/api/chatbot/student/:ma_sv/recalculate-gpa` | Tính lại GPA cho 1 sinh viên.       | Không có     |
| `POST` | `/api/chatbot/admin/recalculate-gpa-all`      | Tính lại GPA cho toàn bộ sinh viên. | Không có     |

### 2.7. API Quản lý Chat & Handoff

| Method | Endpoint                                 | Chức năng                               | Body / Query                                                                        |
| :----- | :--------------------------------------- | :-------------------------------------- | :---------------------------------------------------------------------------------- |
| `POST` | `/api/chatbot/chat`                      | Lưu tin nhắn chat (của Bot hoặc User).  | `{ "user_id": "...", "ma_sv": "...", "message": "...", "role": "user\|assistant" }` |
| `POST` | `/api/chatbot/request-human`             | Sinh viên yêu cầu chuyển cho Cố vấn.    | `{ "conversation_id": "..." }`                                                      |
| `GET`  | `/api/chatbot/conversations/:user_id`    | Lấy danh sách hội thoại của user.       | Không có                                                                            |
| `GET`  | `/api/chatbot/messages/:conversation_id` | Lấy toàn bộ tin nhắn trong 1 hội thoại. | Không có                                                                            |

---

## 👨‍🏫 3. NHÓM CỐ VẤN (`/api/advisor`) 🔒

_(Yêu cầu Token của Admin/Cố vấn)_

| Method | Endpoint                               | Chức năng                                                     | Body / Query |
| :----- | :------------------------------------- | :------------------------------------------------------------ | :----------- |
| `GET`  | `/api/advisor/queue`                   | Lấy danh sách sinh viên đang chờ hỗ trợ.                      | Không có     |
| `POST` | `/api/advisor/accept/:conversation_id` | Cố vấn tiếp nhận phiên chat của SV.                           | Không có     |
| `GET`  | `/api/advisor/student/:ma_sv/profile`  | Xem hồ sơ tổng quan của SV (hiển thị bên phải màn hình chat). | Không có     |

---

## 📝 VÍ DỤ MINH HỌA (cURL)

**1. Đăng nhập Sinh viên:**

```bash
curl -X POST http://localhost:3000/api/auth/student/login \
-H "Content-Type: application/json" \
-d '{"ma_sv":"HN231510604001", "password":"duong@123"}'
```
