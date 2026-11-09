# Tài liệu các API nhóm (dành riêng cho Chatbot)

**Base URL:** `http://192.168.100.50:3000`

> **Mục đích:** Gom nhóm các API riêng lẻ thành các API tổng hợp để
> Chatbot (LLM) chỉ cần gọi một lần là có thể lấy được toàn bộ dữ liệu
> cần thiết. Cách tổ chức này giúp giảm số lượng request, hạn chế độ trễ
> và tối ưu hóa Context Window.

------------------------------------------------------------------------

## 1. Nhóm Hồ sơ cá nhân (Profile Group)

-   **Method:** `GET`
-   **Endpoint:** `/api/chatbot/student/:ma_sv/profile-group`
-   **Mô tả:** Lấy thông tin chi tiết sinh viên, thông tin tổng quan và
    các thống kê học tập.

**Ví dụ request:**

``` http
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/profile-group
```

------------------------------------------------------------------------

## 2. Nhóm Học lực và Điểm số (Academic Group)

-   **Method:** `GET`
-   **Endpoint:** `/api/chatbot/student/:ma_sv/academic-group`
-   **Mô tả:** Lấy toàn bộ dữ liệu về điểm số, GPA, cảnh báo học vụ, môn
    học có kết quả yếu, dự đoán tốt nghiệp và phân tích học lực.

**Ví dụ request:**

``` http
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/academic-group
```

------------------------------------------------------------------------

## 3. Nhóm Tiến độ và Môn học (Progress Group)

-   **Method:** `GET`
-   **Endpoint:** `/api/chatbot/student/:ma_sv/progress-group`
-   **Mô tả:** Lấy trạng thái các môn học, danh sách môn còn nợ, tiến
    trình học tập theo chương trình chuẩn, các môn có thể đăng ký, lịch
    sử đăng ký và gợi ý môn học cho học kỳ tiếp theo.

**Ví dụ request:**

``` http
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/progress-group
```

------------------------------------------------------------------------

## 4. Nhóm Tài chính (Financial Group)

-   **Method:** `GET`
-   **Endpoint:** `/api/chatbot/student/:ma_sv/financial-group`
-   **Mô tả:** Lấy thông tin học phí và công nợ của sinh viên.

**Ví dụ request:**

``` http
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/financial-group
```

------------------------------------------------------------------------

## 5. Nhóm Lịch trình (Schedule Group)

-   **Method:** `GET`
-   **Endpoint:** `/api/chatbot/student/:ma_sv/schedule-group`
-   **Mô tả:** Lấy danh sách lịch thi sắp tới của sinh viên.

**Ví dụ request:**

``` http
GET http://192.168.100.50:3000/api/chatbot/student/HN231510604001/schedule-group
```

------------------------------------------------------------------------

## Lưu ý

-   Thay `:ma_sv` bằng mã sinh viên thực tế cần tra cứu.
-   Các URL ví dụ đang sử dụng mã sinh viên `HN231510604001`.
-   Tất cả endpoint trong tài liệu đều sử dụng phương thức `GET`.
