# 🎓 API Backend - Hệ thống Tư vấn Học tập

Backend Node.js cho chatbot tư vấn học tập cá nhân hóa.

# reset redis

docker exec -it redis redis-cli -a rootpass FLUSHALL

## 📦 Cài đặt

### 1. Clone hoặc copy thư mục này

### 2. Cài đặt dependencies

```bash
npm install
```

### 3. Tạo file `.env`

```bash
cp .env.example .env
```

Sửa file `.env` với thông tin thực:

```env
DB_SERVER=
DB_NAME=
DB_USER=
DB_PASSWORD=
```

### 4. Chạy server

```bash
# Development (với nodemon)
npm run dev

docker exec -it data-service node src/config/check_db.js
```

Server sẽ chạy tại: `http://localhost:3000`

---

## 🚀 API Endpoints

### 1. Health Check

```
GET /health
```

Response:

```json
{
  "status": "OK",
  "timestamp": "2025-01-30T10:00:00.000Z",
  "service": "Tu Van Hoc Tap API"
}
```

---

### 2. Chatbot Query (ENDPOINT CHÍNH)

```
POST /api/chatbot/query
```

**Request Body:**

```json
{
  "ma_sv": "HN231KTCN001",
  "query": "Tôi đang học năm mấy? Nợ môn nào?"
}
```

**Response:**

```json
{
  "success": true,
  "ma_sv": "HN231510604001",
  "query": "Tôi đang học năm mấy? Nợ môn nào?",
  "data": {
    "overview": {
      "ma_sv": "HN231510604001v",
      "ho_ten": "Nguyễn Văn A",
      "nam_hoc_hien_tai": 2,
      "gpa_hien_tai": 2.85,
      "tin_chi_da_dat": 45,
      "so_mon_no": 2,
      "phan_tram_hoan_thanh": 36.59,
      ...
    },
    "details": { ... },
    "gpa": { ... },
    "progress": [ ... ],
    "debtCourses": [
      {
        "ma_mon": "TXFIM320",
        "ten_mon": "Kế toán tài chính 2",
        "so_tin_chi": 3,
        "hoc_ky_chuan": 3,
        "ly_do_no": "CHUA_HOC"
      }
    ],
    "availableCourses": [ ... ],
    "gradeHistory": [ ... ]
  }
}
```

---

### 3. Lấy thông tin tổng quan

```
GET http://localhost:3000/api/chatbot/student/HN231510604001/overview
```

### 4. ⭐ Thông tin chi tiết (MỚI)

```
GET http://localhost:3000/api/chatbot/student/HN231510604001/details
```

**Trả về:** Mã SV, họ tên, ngày sinh, email, SĐT, **mã ngành**, **tên ngành**, **chuyên ngành**, **mã hệ**, **tên hệ**, **loại liên thông**, **hình thức đào tạo**, mã CTĐT, tổng tín chỉ, v.v.

### 5. ⭐ Thống kê học tập (MỚI)

```
GET http://localhost:3000/api/chatbot/student/HN231510604001/statistics
```

**Trả về:** Tổng số môn đã học, tín chỉ đạt, số môn đạt/không đạt, điểm trung bình

### 6. Danh sách môn nợ

```
GET http://localhost:3000/api/chatbot/student/HN231510604001/debt-courses
```

### 7. Tiến độ học tập

```
GET http://localhost:3000/api/chatbot/student/HN231510604001/progress
```

### 8. Thông tin GPA

```
GET http://localhost:3000/api/chatbot/student/HN231510604001/gpa
```

### 9. ⭐ Gợi ý môn học kỳ tiếp

```
POST http://localhost:3000/api/chatbot/student/HN231510604001/suggest
Body: {
  "so_tin_chi": 18
}
```

hoặc

```
Body: {}  // Sẽ lấy max từ CTĐT
```

### 10. Lịch sử điểm

```
GET http://localhost:3000/api/chatbot/student/HN231510604001/grades
```

### 11. ⭐ Tiến trình chuẩn CTĐT (MỚI)

```
GET http://localhost:3000/api/chatbot/student/HN231510604001/curriculum
```

**Trả về:** Danh sách TẤT CẢ môn học trong chương trình đào tạo, theo từng học kỳ chuẩn

### 12. Toàn bộ thông tin

```
GET http://localhost:3000/api/chatbot/student/HN231510604001/full
```

**Trả về:** Giống API `/query` nhưng dùng GET

---

## 🎯 SỬ DỤNG CHO CHATBOT

**API chính:** `POST /api/chatbot/query`

Trả về 10 loại dữ liệu:

1. `details` - Thông tin sinh viên + Ngành + Hệ + CTĐT
2. `statistics` - Thống kê học tập
3. `gpa` - GPA hiện tại
4. `gpaBySemester` - GPA theo từng kỳ
5. `overview` - Báo cáo tổng hợp
6. `progress` - Tiến độ so với chuẩn
7. `standardCurriculum` - Tiến trình chuẩn CTĐT
8. `debtCourses` - Môn nợ
9. `gradeHistory` - Lịch sử điểm
10. `registrationHistory` - Lịch sử đăng ký

---

## 📝 GHI CHÚ

- Tất cả API đều trả về JSON
- API POST cần header: `Content-Type: application/json`
- Mã sinh viên mẫu: `HN231510604001`

---

## 💡 Tích hợp với Chatbot (LLM)

### Ví dụ với Anthropic Claude API:

```javascript
const axios = require("axios");
const Anthropic = require("@anthropic-ai/sdk");

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

async function chatbotResponse(maSV, userQuery) {
  // 1. Lấy dữ liệu từ backend
  const response = await axios.post("http://localhost:3000/api/chatbot/query", {
    ma_sv: maSV,
    query: userQuery,
  });

  const studentData = response.data.data;

  // 2. Tạo prompt cho LLM
  const systemPrompt = `Bạn là trợ lý tư vấn học tập cho sinh viên.
Dữ liệu sinh viên: ${JSON.stringify(studentData, null, 2)}

Nhiệm vụ: Trả lời câu hỏi của sinh viên một cách thân thiện, dễ hiểu.`;

  // 3. Gọi LLM
  const message = await anthropic.messages.create({
    model: "claude-3-5-sonnet-20241022",
    max_tokens: 1024,
    system: systemPrompt,
    messages: [
      {
        role: "user",
        content: userQuery,
      },
    ],
  });

  return message.content[0].text;
}

// Sử dụng:
const answer = await chatbotResponse("HN231510604001", "Tôi đang học năm mấy?");
console.log(answer);
// Output: "Bạn đang học năm 2, đã hoàn thành 36.59% chương trình..."
```

---

## 📂 Cấu trúc thư mục

```
backend_nodejs/
├── config/
│   └── database.js          # Cấu hình SQL Server
├── services/
│   └── studentService.js    # Business logic
├── routes/
│   └── chatbot.js          # API routes
├── server.js               # Main server
├── package.json
├── .env.example
└── README.md
```

---

## 🔒 Bảo mật

- Sử dụng `.env` để lưu thông tin nhạy cảm
- KHÔNG commit file `.env` lên Git
- API hiện tại CHƯA có authentication - nên thêm JWT token khi deploy

---

## 🐛 Xử lý lỗi

### Lỗi: "Không tìm thấy sinh viên"

```json
{
  "error": "Không tìm thấy sinh viên",
  "message": "Không tìm thấy sinh viên với mã: HN231510604001"
}
```

### Lỗi: "Thiếu mã sinh viên"

```json
{
  "error": "Thiếu mã sinh viên",
  "message": "Vui lòng cung cấp mã sinh viên"
}
```

---

## 📊 Test API với cURL

```bash
# Health check
curl http://localhost:3000/health

# Lấy thông tin sinh viên
curl http://localhost:3000/api/chatbot/student/HN231510604001/overview

# Chatbot query
curl -X POST http://localhost:3000/api/chatbot/query \
  -H "Content-Type: application/json" \
  -d '{
    "ma_sv": "HN231510604001",
    "query": "Tôi nợ môn nào?"
  }'
```
