-- 1. Bảng User
CREATE TABLE chat_users (
    user_id NVARCHAR(100) PRIMARY KEY,   -- ID lưu ở localStorage
    ma_sv NVARCHAR(20) NULL,             -- Mã sinh viên
    ho_ten NVARCHAR(100) NULL,           -- Họ tên sinh viên
    created_at DATETIME DEFAULT GETDATE(),
    last_seen DATETIME DEFAULT GETDATE(),
    is_guest BIT DEFAULT 1               -- 1 = khách, 0 = sinh viên
);

-- 2. Bảng Hội thoại
CREATE TABLE chat_conversations (
    conversation_id NVARCHAR(100) PRIMARY KEY,
    user_id NVARCHAR(100) NOT NULL,
    title NVARCHAR(200),
    created_at DATETIME DEFAULT GETDATE(),
    last_activity DATETIME DEFAULT GETDATE(),
    
    -- Khóa ngoại: Xóa user -> Xóa hội thoại
    CONSTRAINT FK_ChatUsers FOREIGN KEY (user_id) 
    REFERENCES chat_users(user_id) ON DELETE CASCADE
);

-- Tạo Index để load danh sách hội thoại của 1 user nhanh hơn
CREATE INDEX IX_Conversations_UserID ON chat_conversations(user_id);

-- 3. Bảng Tin nhắn
CREATE TABLE chat_messages (
    message_id BIGINT IDENTITY PRIMARY KEY,
    conversation_id NVARCHAR(100),
    role NVARCHAR(20),       -- user / assistant
    message NVARCHAR(MAX),
    intent NVARCHAR(100),
    created_at DATETIME DEFAULT GETDATE(),

    -- Khóa ngoại: Xóa hội thoại -> Xóa tin nhắn
    CONSTRAINT FK_ChatConversations FOREIGN KEY (conversation_id) 
    REFERENCES chat_conversations(conversation_id) ON DELETE CASCADE
);

-- Tạo Index để load tin nhắn trong 1 cuộc chat nhanh hơn
CREATE INDEX IX_Messages_ConversationID ON chat_messages(conversation_id);

-- data mẫu
UPDATE chat_users
SET 
    ma_sv = 'B21DCCN001',
    ho_ten = N'Nguyễn Văn A',
    is_guest = 0,
    created_at = GETDATE() -- Cập nhật lại mốc thời gian để an toàn tuyệt đối (tùy chọn)
WHERE user_id = 'u_123';

-- Hệ thống sẽ tự động quét và xóa sạch dấu vết của khách vãng lai sau 3 ngày
DELETE FROM chat_users
WHERE is_guest = 1 
AND created_at < DATEADD(day, -3, GETDATE());