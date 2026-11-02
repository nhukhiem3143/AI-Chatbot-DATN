# Thông tin sinh viên

### Tổng quan học tập

Endpoint: `GET /api/chatbot/student/:ma_sv/overview`  
GPA, tín chỉ, môn nợ, xếp loại, cảnh báo.
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/overview

### Thông tin chi tiết

Endpoint: `GET /api/chatbot/student/:ma_sv/details`  
Thông tin sinh viên + CTĐT + ngành + hệ đào tạo + chuyên ngành.

GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/details

### Thống kê học tập

Endpoint: `GET /api/chatbot/student/:ma_sv/statistics`  
Tổng môn đã học, đạt / trượt / đang học, tổng tín chỉ, điểm TB.

GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/statistics

## Môn học

### Danh sách môn nợ

Endpoint: `GET /api/chatbot/student/:ma_sv/debt-courses`  
Các môn bắt buộc chưa học hoặc trượt.

GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/debt-courses

### Tiến độ học tập

Endpoint: `GET /api/chatbot/student/:ma_sv/progress`  
Trạng thái môn: Đã đạt / Đang học / Chưa học / Trượt.

GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/progress

### Môn có thể đăng ký

Endpoint: `GET /api/chatbot/student/:ma_sv/available-courses`

GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/available-courses
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/available-courses?hoc_ky=2

### Tiến trình chuẩn CTĐT

Endpoint: `GET /api/chatbot/student/:ma_sv/curriculum`

GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/curriculum

## Điểm số

### Lịch sử điểm

Endpoint: `GET /api/chatbot/student/:ma_sv/grades`

GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/grades
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/grades?hoc_ky=2

### Kết quả lần học cuối

Endpoint: `GET /api/chatbot/student/:ma_sv/latest-results`

GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/latest-results

### Lịch sử đăng ký lớp

Endpoint: `GET /api/chatbot/student/:ma_sv/registrations`

GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/registrations

## GPA & Tốt nghiệp

### Thông tin GPA

Endpoint: `GET /api/chatbot/student/:ma_sv/gpa`

GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/gpa

### Cảnh báo học vụ

Endpoint: `GET /api/chatbot/student/:ma_sv/warning`

GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/warning

### Phân tích môn yếu

Endpoint: `GET /api/chatbot/student/:ma_sv/weak-courses`

GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/weak-courses

### Dự đoán tốt nghiệp

Endpoint: `GET /api/chatbot/student/:ma_sv/graduation`

GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/graduation

### Phân tích học lực

Endpoint: `GET /api/chatbot/student/:ma_sv/analyze`

GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/analyze

## Full Data

### Toàn bộ dữ liệu sinh viên

Endpoint: `GET /api/chatbot/student/:ma_sv/full`

GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/full

# 3. POST APIs

## Chatbot

### Gửi câu hỏi tới chatbot

Endpoint: `POST /api/chatbot/query`

POST http://192.168.100.50:3000/api/chatbot/student/HN231510604001/suggest

Endpoint: `POST /api/chatbot/student/:ma_sv/recalculate-gpa`

POST http://192.168.100.50:3000/api/chatbot/student/HN231510604001/recalculate-gpa

### Tính lại GPA toàn bộ sinh viên

Endpoint: `POST /api/chatbot/admin/recalculate-gpa-all`

POST http://192.168.100.50:3000/api/chatbot/admin/recalculate-gpa-all

## Chat History

### Lấy danh sách hội thoại của người dùng:

Endpoint: `GET /api/chatbot/conversations/:user_id`
GET http://192.168.100.50:3000/api/chatbot/conversations/user_bi17mr78

Chức năng: Trả về danh sách gồm ID hội thoại, tiêu đề và thời gian hoạt động gần nhất để hiển thị lên sidebar.

### Lấy chi tiết tin nhắn trong một hội thoại:

Endpoint: `GET /api/chatbot/messages/:conversation_id`
GET http://192.168.100.50:3000/api/chatbot/messages/04a3962f-0456-4f9a-9052-bb541ee3b093

Chức năng: Truy xuất toàn bộ lịch sử tin nhắn (role, message, created_at) của một conversation_id cụ thể.

### Lấy thông tin người dùng (để Rasa khôi phục Slots):

Endpoint: `GET /api/chatbot/users/:user_id`
GET http://192.168.100.50:3000/api/chatbot/users/user_bi17mr78
Chức năng: Kiểm tra thông tin ma_sv, ho_ten và trạng thái khách vãng lai.
