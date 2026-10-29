# 1. Health check
## GET
http://localhost:3000/health

# 2. Endpoint chính cho chatbot not
## POST
http://localhost:3000/api/chatbot/query
(Body ví dụ: {"ma_sv": "HN231510604001", "query": "Tôi nợ môn nào?"})

# 3. Thông tin tổng quan
## GET
http://localhost:3000/api/chatbot/student/HN231510604001/overview

# 4. Danh sách môn nợ
GET
http://localhost:3000/api/chatbot/student/HN231510604001/debt-courses

# 5. Tiến độ học tập
## GET
http://localhost:3000/api/chatbot/student/HN231510604001/progress

# 6. Thông tin GPA
## GET
http://localhost:3000/api/chatbot/student/HN231510604001/gpa

# 7. Gợi ý môn học kỳ tiếp
## POST
http://localhost:3000/api/chatbot/student/HN231510604001/suggest
(Body ví dụ: {"so_tin_chi": 18})

# 8. Lịch sử điểm
## GET
http://localhost:3000/api/chatbot/student/HN231510604001/grades

# 9. Toàn bộ thông tin (full data)
## GET
http://localhost:3000/api/chatbot/student/HN231510604001/full