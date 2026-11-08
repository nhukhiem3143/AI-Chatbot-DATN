import pypandoc

content = r"""# TÀI LIỆU API – DÀNH CHO SINH VIÊN HN231510604001

**Base URL:** `http://192.168.100.50:3000`

> Tài liệu tổng hợp các API phục vụ tra cứu thông tin học tập, điểm số, tiến độ đào tạo, học phí, lịch thi và chức năng hỗ trợ tư vấn sinh viên.
>
> **Lưu ý bảo mật:** Các thông tin đăng nhập trong tài liệu là dữ liệu mẫu được cung cấp. Không chia sẻ công khai tài liệu chứa mật khẩu hoặc token thật.

---

## 1. Tài khoản & đăng nhập

### 1.1. Đăng nhập sinh viên

- **Method:** `POST`
- **Endpoint:** `/api/auth/student/login`

**Request:**

```http
POST http://192.168.100.50:3000/api/auth/student/login
Content-Type: application/json
```

```json
{
  "ma_sv": "HN231510604001",
  "password": "duong@123"
}
```

### 1.2. Đăng nhập Admin / Cố vấn

- **Method:** `POST`
- **Endpoint:** `/api/auth/login`

**Request:**

```http
POST http://192.168.100.50:3000/api/auth/login
Content-Type: application/json
```

```json
{
  "username": "covan_dhg",
  "password": "covan@123"
}
```

---

## 2. Tổng quan & thông tin cá nhân

### 2.1. Tổng quan học tập

- **Method:** `GET`
- **Endpoint:** `/api/chatbot/student/:ma_sv/overview`
- **Mô tả:** Lấy GPA, tín chỉ, môn nợ, xếp loại và cảnh báo học tập.

```http
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/overview
```

### 2.2. Thông tin chi tiết

- **Method:** `GET`
- **Endpoint:** `/api/chatbot/student/:ma_sv/details`
- **Mô tả:** Lấy thông tin sinh viên, chương trình đào tạo, ngành, hệ đào tạo và chuyên ngành.

```http
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/details
```

### 2.3. Thống kê học tập

- **Method:** `GET`
- **Endpoint:** `/api/chatbot/student/:ma_sv/statistics`
- **Mô tả:** Thống kê tổng số môn đã học, số môn đạt / trượt / đang học, tổng tín chỉ và điểm trung bình.

```http
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/statistics
```

---

## 3. Môn học & tiến độ

### 3.1. Danh sách môn nợ

- **Method:** `GET`
- **Endpoint:** `/api/chatbot/student/:ma_sv/debt-courses`
- **Mô tả:** Lấy danh sách các môn bắt buộc chưa học hoặc đã trượt.

```http
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/debt-courses
```

### 3.2. Tiến độ học tập

- **Method:** `GET`
- **Endpoint:** `/api/chatbot/student/:ma_sv/progress`
- **Mô tả:** Lấy trạng thái từng môn học: Đã đạt / Đang học / Chưa học / Trượt.

```http
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/progress
```

### 3.3. Môn có thể đăng ký

- **Method:** `GET`
- **Endpoint:** `/api/chatbot/student/:ma_sv/available-courses`
- **Mô tả:** Lấy danh sách môn học có thể đăng ký.

**Không lọc học kỳ:**

```http
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/available-courses
```

**Lọc theo học kỳ:**

```http
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/available-courses?hoc_ky=2
```

### 3.4. Tiến trình chuẩn chương trình đào tạo

- **Method:** `GET`
- **Endpoint:** `/api/chatbot/student/:ma_sv/curriculum`
- **Mô tả:** Đối chiếu tiến độ học tập của sinh viên với chương trình đào tạo chuẩn.

```http
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/curriculum
```

### 3.5. Gợi ý môn học kỳ tiếp theo

- **Method:** `POST`
- **Endpoint:** `/api/chatbot/student/:ma_sv/suggest`
- **Mô tả:** Đề xuất danh sách môn học dựa trên số tín chỉ mong muốn và mức độ ưu tiên môn nợ.

**Request:**

```http
POST http://192.168.100.50:3000/api/chatbot/student/HN231510604001/suggest
Content-Type: application/json
```

```json
{
  "so_tin_chi": 18,
  "uu_tien_mon_no": true
}
```

---

## 4. Điểm số & lịch sử

### 4.1. Lịch sử điểm

- **Method:** `GET`
- **Endpoint:** `/api/chatbot/student/:ma_sv/grades`
- **Mô tả:** Lấy lịch sử điểm các môn học.

**Toàn bộ học kỳ:**

```http
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/grades
```

**Lọc theo học kỳ:**

```http
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/grades?hoc_ky=2
```

### 4.2. Kết quả lần học cuối

- **Method:** `GET`
- **Endpoint:** `/api/chatbot/student/:ma_sv/latest-results`
- **Mô tả:** Lấy kết quả của lần học gần nhất đối với các môn học.

```http
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/latest-results
```

### 4.3. Lịch sử đăng ký lớp

- **Method:** `GET`
- **Endpoint:** `/api/chatbot/student/:ma_sv/registrations`
- **Mô tả:** Lấy lịch sử đăng ký các lớp học phần.

```http
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/registrations
```

---

## 5. GPA & tốt nghiệp

### 5.1. Thông tin GPA

- **Method:** `GET`
- **Endpoint:** `/api/chatbot/student/:ma_sv/gpa`
- **Mô tả:** Lấy thông tin điểm trung bình tích lũy (GPA).

```http
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/gpa
```

### 5.2. Cảnh báo học vụ

- **Method:** `GET`
- **Endpoint:** `/api/chatbot/student/:ma_sv/warning`
- **Mô tả:** Lấy các cảnh báo liên quan đến tình trạng học tập và học vụ.

```http
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/warning
```

### 5.3. Phân tích môn yếu

- **Method:** `GET`
- **Endpoint:** `/api/chatbot/student/:ma_sv/weak-courses`
- **Mô tả:** Phân tích các môn có kết quả học tập thấp hoặc cần cải thiện.

```http
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/weak-courses
```

### 5.4. Dự đoán tốt nghiệp

- **Method:** `GET`
- **Endpoint:** `/api/chatbot/student/:ma_sv/graduation`
- **Mô tả:** Phân tích tiến độ và khả năng đáp ứng điều kiện tốt nghiệp.

```http
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/graduation
```

### 5.5. Phân tích học lực tổng hợp

- **Method:** `GET`
- **Endpoint:** `/api/chatbot/student/:ma_sv/analyze`
- **Mô tả:** Tổng hợp và phân tích tình hình học tập của sinh viên.

```http
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/analyze
```

---

## 6. Học phí & lịch thi

### 6.1. Tình trạng học phí

- **Method:** `GET`
- **Endpoint:** `/api/chatbot/student/:ma_sv/tuition`
- **Mô tả:** Tra cứu thông tin và tình trạng học phí của sinh viên.

```http
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/tuition
```

### 6.2. Lịch thi sắp tới

- **Method:** `GET`
- **Endpoint:** `/api/chatbot/student/:ma_sv/exams`
- **Mô tả:** Lấy danh sách lịch thi sắp tới của sinh viên.

```http
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/exams
```

---

## 7. Full Data – Dành cho LLM & Dashboard

### 7.1. Toàn bộ dữ liệu sinh viên

- **Method:** `GET`
- **Endpoint:** `/api/chatbot/student/:ma_sv/full`
- **Mô tả:** Lấy dữ liệu tổng hợp của sinh viên, phục vụ LLM và Dashboard.

```http
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/full
```

### 7.2. Tổng hợp dữ liệu dành riêng cho LLM query

- **Method:** `POST`
- **Endpoint:** `/api/chatbot/query`
- **Mô tả:** Gửi mã sinh viên và câu hỏi để hệ thống tổng hợp dữ liệu phù hợp.

**Request:**

```http
POST http://192.168.100.50:3000/api/chatbot/query
Content-Type: application/json
```

```json
{
  "ma_sv": "HN231510604001",
  "query": "Học phí của em thế nào?"
}
```

---

## 8. Tính toán lại – Dành cho Admin

### 8.1. Tính lại GPA cho một sinh viên

- **Method:** `POST`
- **Endpoint:** `/api/chatbot/student/:ma_sv/recalculate-gpa`
- **Mô tả:** Thực hiện tính toán lại GPA cho sinh viên được chỉ định.

```http
POST http://192.168.100.50:3000/api/chatbot/student/HN231510604001/recalculate-gpa
```

### 8.2. Tính lại GPA toàn bộ sinh viên

- **Method:** `POST`
- **Endpoint:** `/api/chatbot/admin/recalculate-gpa-all`
- **Mô tả:** Thực hiện tính toán lại GPA cho toàn bộ sinh viên trong hệ thống.

```http
POST http://192.168.100.50:3000/api/chatbot/admin/recalculate-gpa-all
```

---

## 9. Chat History & Handoff – Lịch sử chat và chuyển cố vấn

### 9.1. Lưu tin nhắn

- **Method:** `POST`
- **Endpoint:** `/api/chatbot/chat`
- **Mô tả:** Lưu một tin nhắn vào lịch sử hội thoại.

**Request:**

```http
POST http://192.168.100.50:3000/api/chatbot/chat
Content-Type: application/json
```

```json
{
  "user_id": "user_bi17mr78",
  "ma_sv": "HN231510604001",
  "message": "Chào bot",
  "role": "user"
}
```

### 9.2. Yêu cầu gặp cố vấn

- **Method:** `POST`
- **Endpoint:** `/api/chatbot/request-human`
- **Mô tả:** Gửi yêu cầu chuyển cuộc hội thoại sang cố vấn.

**Request:**

```http
POST http://192.168.100.50:3000/api/chatbot/request-human
Content-Type: application/json
```

```json
{
  "conversation_id": "04a3962f-0456-4f9a-9052-bb541ee3b093"
}
```

### 9.3. Lấy danh sách hội thoại

- **Method:** `GET`
- **Endpoint:** `/api/chatbot/conversations/:user_id`
- **Mô tả:** Lấy danh sách các cuộc hội thoại của người dùng.

```http
GET http://192.168.100.50:3000/api/chatbot/conversations/user_bi17mr78
```

### 9.4. Lấy chi tiết tin nhắn trong hội thoại

- **Method:** `GET`
- **Endpoint:** `/api/chatbot/messages/:conversation_id`
- **Mô tả:** Lấy danh sách tin nhắn thuộc một cuộc hội thoại.

```http
GET http://192.168.100.50:3000/api/chatbot/messages/04a3962f-0456-4f9a-9052-bb541ee3b093
```

---

## 10. API dành cho Cố vấn

> **Yêu cầu:** Token đăng nhập Admin/Cố vấn hợp lệ.

### 10.1. Danh sách sinh viên đang chờ

- **Method:** `GET`
- **Endpoint:** `/api/advisor/queue`
- **Mô tả:** Lấy danh sách các cuộc hội thoại đang chờ cố vấn tiếp nhận.

```http
GET http://192.168.100.50:3000/api/advisor/queue
```

### 10.2. Tiếp nhận phiên chat

- **Method:** `POST`
- **Endpoint:** `/api/advisor/accept/:conversation_id`
- **Mô tả:** Cố vấn tiếp nhận một phiên hội thoại.

```http
POST http://192.168.100.50:3000/api/advisor/accept/04a3962f-0456-4f9a-9052-bb541ee3b093
```

### 10.3. Xem hồ sơ sinh viên

- **Method:** `GET`
- **Endpoint:** `/api/advisor/student/:ma_sv/profile`
- **Mô tả:** Lấy hồ sơ sinh viên để hiển thị bên phải khung chat của cố vấn.

```http
GET http://192.168.100.50:3000/api/advisor/student/HN231510604001/profile
```

---

## Ghi chú chung

- `:ma_sv`: Thay bằng mã sinh viên cần tra cứu. Trong tài liệu này đang sử dụng mã `HN231510604001`.
- `:user_id`: Thay bằng ID người dùng tương ứng.
- `:conversation_id`: Thay bằng ID cuộc hội thoại tương ứng.
- `hoc_ky`: Tham số query dùng để lọc theo học kỳ, ví dụ `hoc_ky=2`.
- Các API `POST` có JSON body cần gửi header `Content-Type: application/json`.
- Các API dành cho Admin/Cố vấn cần gửi token xác thực hợp lệ theo cơ chế xác thực của hệ thống. Ví dụ header thường dùng:

```http
Authorization: Bearer <access_token>
```

- Tài liệu mô tả endpoint và request mẫu; cấu trúc response, mã lỗi và quy tắc phân quyền chi tiết cần đối chiếu với mã nguồn backend thực tế.
"""
output_path = "/mnt/data/Tai_lieu_API_Sinh_vien_HN231510604001.md"
pypandoc.convert_text(content, "md", format="md", outputfile=output_path, extra_args=["--standalone"])
print(output_path)
