<div align="center">
  
# 🤖 ETALI - Hệ Thống Chatbot Hỗ Trợ Sinh Viên & Tư Vấn Học Vụ

**Đồ án Tốt nghiệp - Trường Đại học Kỹ thuật Công nghiệp (TNUT)**

[![Demo](https://img.shields.io/badge/Live_Demo-demo.tuvanhoctap.io.vn-success?style=for-the-badge&logo=vercel)](https://demo.tuvanhoctap.io.vn/)
[![React](https://img.shields.io/badge/Frontend-ReactJS%20%2B%20TypeScript-blue?style=for-the-badge&logo=react)](https://reactjs.org/)
[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688?style=for-the-badge&logo=fastapi)](https://fastapi.tiangolo.com/)
[![Docker](https://img.shields.io/badge/Deploy-Docker-2496ED?style=for-the-badge&logo=docker)](https://www.docker.com/)

*Giải pháp AI hỗ trợ giải đáp thắc mắc và tư vấn học vụ tự động cho sinh viên hệ Đào tạo từ xa.*
</div>

---

## 📖 Giới thiệu

**ETALI** là một hệ thống Chatbot thông minh ứng dụng công nghệ **RAG (Retrieval-Augmented Generation)** nhằm giải quyết bài toán tư vấn học vụ cho sinh viên hệ đào tạo từ xa. Hệ thống không chỉ tự động trả lời các câu hỏi thường gặp mà còn tích hợp tính năng **chuyển tiếp (Human-in-the-loop)** cho phép sinh viên kết nối trực tiếp với Cố vấn học tập khi cần thiết.

Dự án được thiết kế theo kiến trúc **Microservices**, đảm bảo tính mở rộng, hiệu năng cao và dễ dàng triển khai.

## ✨ Tính năng nổi bật

Hệ thống được chia làm 4 phân quyền chính với đầy đủ tính năng nghiệp vụ:

### 1. 👤 Chế độ Khách (Guest)
- Trải nghiệm Chatbot ngay tại trang chủ mà không cần đăng nhập.
- Đặt câu hỏi về tuyển sinh, ngành đào tạo, lịch học, quy chế.
- Nhận phản hồi có cấu trúc, kèm theo các nút câu hỏi gợi ý (Suggestions).
- Tự động từ chối các câu hỏi ngoài phạm vi hoặc yêu cầu đăng nhập khi hỏi về điểm cá nhân.

### 2. 🎓 Chế độ Sinh viên (Student)
- Tra cứu điểm số, GPA, số tín chỉ tích lũy, môn nợ.
- Trò chuyện với Trợ lý ảo (AI) để giải đáp thắc mắc.
- **Chuyển câu hỏi cho Cố vấn:** Khi Bot không trả lời được, sinh viên có thể yêu cầu kết nối trực tiếp với Cố vấn học tập.
- Xem lịch sử chat và nhận thông báo tin nhắn mới.

### 3. 👨‍🏫 Chế độ Cố vấn học tập (Advisor)
- Quản lý danh sách sinh viên được phân công phụ trách.
- **Hộp thư Zalo-style:** Nhận tin nhắn chuyển tiếp từ Bot, trực tiếp trò chuyện với sinh viên.
- Xem hồ sơ chi tiết của sinh viên (GPA, cảnh báo học vụ, biểu đồ xu hướng).
- Ghi chú nội bộ (Note) cho từng sinh viên.
- Thống kê, báo cáo phân bố GPA và tương tác.

### 4. 🛡️ Chế độ Quản trị viên (Admin)
- **Quản lý tri thức (RAG):** Upload, xem, xóa và lập chỉ mục (Index) các tài liệu (Markdown, PDF).
- **Kiểm thử RAG:** Chạy thử truy xuất (Retrieval), đo thời gian phản hồi và đánh giá chất lượng câu trả lời.
- **Quản lý người dùng:** Phân quyền, quản lý tài khoản sinh viên và cố vấn.
- **Nhật ký hệ thống (Logs):** Theo dõi các lượt gọi API, lỗi hệ thống.
- **Cấu hình Bot:** Tinh chỉnh Prompt, tham số nhiệt độ (Temperature), ngưỡng Rerank.

---

## 🏗️ Kiến trúc hệ thống

Dự án được triển khai dưới dạng các Docker Container độc lập:

- **Frontend:** ReactJS + Vite + TypeScript (Phục vụ qua Nginx).
- **AI Service:** FastAPI + LangChain (Xử lý RAG, sinh câu trả lời, Vector Search).
- **Intent Service:** Xử lý phân loại ý định (Intent Classification) của người dùng.
- **Data Service:** Kết nối Database, xử lý logic nghiệp vụ (Điểm, GPA, User).
- **Databases:** MySQL (Dữ liệu quan hệ) & Redis (Cache, Session).
- **Redis Insight:** Giao diện quản lý Redis.

## 🛠️ Công nghệ sử dụng

| Lĩnh vực | Công nghệ |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite, Recharts, Lucide Icons |
| **Backend** | Python (FastAPI), Node.js, Uvicorn |
| **AI / LLM** | RAG Pipeline, Vector Database, LangChain |
| **Database** | MySQL 8.0, Redis 7 |
| **DevOps** | Docker, Docker Compose, Nginx |

---

## 🚀 Hướng dẫn cài đặt (Local)

### Yêu cầu hệ thống
- Đã cài đặt [Docker](https://docs.docker.com/get-docker/) và [Docker Compose](https://docs.docker.com/compose/install/).
- Git.

### Các bước chạy dự án

1. **Clone dự án:**
   ```bash
   git clone https://github.com/nhukhiem3143/AI-Chatbot-DATN.git
   cd AI-Chatbot-DATN

Cấu hình biến môi trường:
Tạo file .env từ file mẫu (nếu có) và điền các API Key cần thiết (OpenAI, Gemini, v.v.).

```bash
cp .env.example .env
```
Khởi chạy hệ thống bằng Docker:
```bash
docker compose up -d --build
```
Truy cập ứng dụng:
```bash
Giao diện chính: http://localhost:5173
API AI Service: http://localhost:8000
API Intent Service: http://localhost:8001
phpMyAdmin (MySQL): http://localhost:8080
Redis Insight: http://localhost:5540
```
# Cấu trúc thư mục
```text
AI-Chatbot-DATN/
├── frontend/          # Source code ReactJS (Giao diện người dùng)
├── backend/        # Source code FastAPI (Xử lý RAG & LLM)
|   ├── ai-service/        # Source code FastAPI (Luồng chính AI)
|   ├── intent-service/    # Source code FastAPI (Phân loại ý định)
|   ├── data-service/      # Source code API xử lý dữ liệu 
|   ├── rag-service/      # Source code API xử lý dữ liệu (Xử lý RAG)
├── docker-compose.yml # Cấu hình Docker
└── README.md          # Tài liệu dự án
```
# Tác giả
**Nguyễn Như Khiêm**  
*Sinh viên Trường Đại học Kỹ thuật Công nghiệp (TNUT).*  
*Đồ án Tốt nghiệp: Xây dựng hệ thống chatbot hỗ trợ sinh viên và tư vấn học vụ cho sinh viên hệ đào tạo từ xa.*
