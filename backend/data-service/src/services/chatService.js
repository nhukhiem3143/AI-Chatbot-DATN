/**
 * chatService.js
 * Thay thế history.py - Quản lý Chat Users, Conversations, Messages
 * CRUD cho MySQL: chat_users, chat_conversations, chat_messages
 */

const { getPool } = require('../config/database');
const { v4: uuidv4 } = require('uuid');

/**
 * 📌 User Management
 */

/**
 * Lấy thông tin user từ DB
 * @param {string} userId 
 * @returns {Promise<{ma_sv, ho_ten, is_guest}>}
 */
async function getUserInfo(userId) {
    try {
        const pool = await getPool();
        const conn = await pool.getConnection();
        try {
            const [rows] = await conn.query(
                'SELECT ma_sv, ho_ten, is_guest FROM chat_users WHERE user_id = ?',
                [userId]
            );
            conn.release();
            
            if (rows.length > 0) {
                return {
                    ma_sv: rows[0].ma_sv,
                    ho_ten: rows[0].ho_ten,
                    is_guest: rows[0].is_guest === 1
                };
            }
            return null;
        } catch (e) {
            conn.release();
            throw e;
        }
    } catch (e) {
        console.error('❌ [getUserInfo] Lỗi:', e.message);
        throw e;
    }
}

/**
 * Cập nhật tên sinh viên (được gọi từ Rasa action_session_start)
 * @param {string} userId 
 * @param {string} hoTen 
 */
async function updateUserName(userId, hoTen) {
    try {
        const pool = await getPool();
        const conn = await pool.getConnection();
        try {
            await conn.query(
                'UPDATE chat_users SET ho_ten = ? WHERE user_id = ? AND (ho_ten IS NULL OR ho_ten = "")',
                [hoTen, userId]
            );
            conn.release();
        } catch (e) {
            conn.release();
            throw e;
        }
    } catch (e) {
        console.error('❌ [updateUserName] Lỗi:', e.message);
    }
}

/**
 * 📌 Conversation Management
 */

/**
 * Tạo cuộc hội thoại mới
 * @param {string} userId 
 * @param {string} maSv 
 * @param {string} title 
 * @returns {Promise<string>} conversation_id
 */
async function createConversation(userId, maSv = null, title = 'Hội thoại mới') {
    try {
        const pool = await getPool();
        const conn = await pool.getConnection();
        try {
            const convId = uuidv4();

            // 1. UPSERT user nếu chưa tồn tại
            const [userExists] = await conn.query(
                'SELECT user_id FROM chat_users WHERE user_id = ?',
                [userId]
            );

            if (userExists.length === 0) {
                await conn.query(
                    'INSERT INTO chat_users (user_id, ma_sv, is_guest, created_at, last_seen) VALUES (?, ?, 1, NOW(), NOW())',
                    [userId, maSv]
                );
            }

            // 2. Tạo conversation
            await conn.query(
                'INSERT INTO chat_conversations (conversation_id, user_id, title, created_at, last_activity) VALUES (?, ?, ?, NOW(), NOW())',
                [convId, userId, title]
            );

            conn.release();
            return convId;
        } catch (e) {
            conn.release();
            throw e;
        }
    } catch (e) {
        console.error('❌ [createConversation] Lỗi:', e.message);
        throw e;
    }
}

/**
 * Lấy danh sách conversations của user
 * @param {string} userId 
 * @returns {Promise<Array>} [{conversation_id, title, last_activity}, ...]
 */
async function getConversationsByUser(userId) {
    try {
        const pool = await getPool();
        const conn = await pool.getConnection();
        try {
            const [rows] = await conn.query(
                'SELECT conversation_id, title, last_activity FROM chat_conversations WHERE user_id = ? ORDER BY last_activity DESC',
                [userId]
            );
            conn.release();

            return rows.map(r => ({
                conversation_id: r.conversation_id,
                title: r.title || 'Hội thoại',
                last_activity: r.last_activity ? r.last_activity.toISOString().split('T')[0] : ''
            }));
        } catch (e) {
            conn.release();
            throw e;
        }
    } catch (e) {
        console.error('❌ [getConversationsByUser] Lỗi:', e.message);
        throw e;
    }
}

/**
 * Cập nhật tiêu đề conversation
 * @param {string} convId 
 * @param {string} title 
 */
async function updateConversationTitle(convId, title) {
    try {
        const pool = await getPool();
        const conn = await pool.getConnection();
        try {
            await conn.query(
                'UPDATE chat_conversations SET title = ? WHERE conversation_id = ?',
                [title.substring(0, 200), convId]
            );
            conn.release();
        } catch (e) {
            conn.release();
            throw e;
        }
    } catch (e) {
        console.error('❌ [updateConversationTitle] Lỗi:', e.message);
    }
}

/**
 * Xóa conversation (cascade → xóa messages)
 * @param {string} convId 
 * @param {string} userId 
 * @returns {Promise<boolean>}
 */
async function deleteConversation(convId, userId) {
    try {
        const pool = await getPool();
        const conn = await pool.getConnection();
        try {
            const [result] = await conn.query(
                'DELETE FROM chat_conversations WHERE conversation_id = ? AND user_id = ?',
                [convId, userId]
            );
            conn.release();
            return result.affectedRows > 0;
        } catch (e) {
            conn.release();
            throw e;
        }
    } catch (e) {
        console.error('❌ [deleteConversation] Lỗi:', e.message);
        return false;
    }
}

/**
 * 📌 Message Management
 */

/**
 * Lưu tin nhắn + Upsert user + Quản lý conversation
 * ⭐ Hàm chính thay thế handle_user_and_save_message() từ history.py
 * @param {object} params {userId, maSv, message, role, conversationId, hoTen}
 * @returns {Promise<string>} conversation_id
 */
async function saveMessage(params) {
    const {
        userId,
        maSv = null,
        message,
        role, // "user" | "assistant"
        conversationId = null,
        hoTen = null
    } = params;

    try {
        const pool = await getPool();
        const conn = await pool.getConnection();
        try {
            // === BƯỚC 1: UPSERT User ===
            const [userExists] = await conn.query(
                'SELECT is_guest FROM chat_users WHERE user_id = ?',
                [userId]
            );

            if (userExists.length === 0) {
                // Tạo user mới
                await conn.query(
                    'INSERT INTO chat_users (user_id, ma_sv, is_guest, created_at, last_seen) VALUES (?, ?, 1, NOW(), NOW())',
                    [userId, maSv]
                );
            } else {
                // Cập nhật last_seen
                await conn.query(
                    'UPDATE chat_users SET last_seen = NOW() WHERE user_id = ?',
                    [userId]
                );

                // Nâng cấp Khách → Sinh viên nếu có mã SV
                if (maSv && userExists[0].is_guest === 1) {
                    await conn.query(
                        'UPDATE chat_users SET ma_sv = ?, is_guest = 0 WHERE user_id = ?',
                        [maSv, userId]
                    );
                }
            }

            // === BƯỚC 2: Lưu tên nếu có ===
            if (hoTen) {
                await conn.query(
                    'UPDATE chat_users SET ho_ten = ? WHERE user_id = ? AND (ho_ten IS NULL OR ho_ten = "")',
                    [hoTen, userId]
                );
            }

            // === BƯỚC 3: Xác định conversation_id ===
            let convId = conversationId;

            if (convId) {
                // Kiểm tra conversation tồn tại không
                const [convExists] = await conn.query(
                    'SELECT conversation_id FROM chat_conversations WHERE conversation_id = ? AND user_id = ?',
                    [convId, userId]
                );

                if (convExists.length > 0) {
                    // Cập nhật last_activity
                    await conn.query(
                        'UPDATE chat_conversations SET last_activity = NOW() WHERE conversation_id = ?',
                        [convId]
                    );
                } else {
                    // Tạo conversation mới
                    convId = uuidv4();
                    await conn.query(
                        'INSERT INTO chat_conversations (conversation_id, user_id, title, created_at, last_activity) VALUES (?, ?, "Hội thoại tự động", NOW(), NOW())',
                        [convId, userId]
                    );
                }
            } else {
                // Lấy conversation gần nhất trong ngày
                const today = new Date().toISOString().split('T')[0];
                const [convLatest] = await conn.query(
                    'SELECT conversation_id FROM chat_conversations WHERE user_id = ? AND DATE(last_activity) = CURDATE() ORDER BY last_activity DESC LIMIT 1',
                    [userId]
                );

                if (convLatest.length > 0) {
                    convId = convLatest[0].conversation_id;
                    await conn.query(
                        'UPDATE chat_conversations SET last_activity = NOW() WHERE conversation_id = ?',
                        [convId]
                    );
                } else {
                    // Tạo conversation mới
                    convId = uuidv4();
                    await conn.query(
                        'INSERT INTO chat_conversations (conversation_id, user_id, title, created_at, last_activity) VALUES (?, ?, "Hội thoại tự động", NOW(), NOW())',
                        [convId, userId]
                    );
                }
            }

            // === BƯỚC 4: Lưu Message ===
            await conn.query(
                'INSERT INTO chat_messages (conversation_id, role, message, created_at) VALUES (?, ?, ?, NOW())',
                [convId, role, message]
            );

            conn.release();
            return convId;

        } catch (e) {
            conn.release();
            throw e;
        }
    } catch (e) {
        console.error('❌ [saveMessage] Lỗi:', e.message);
        throw e;
    }
}

/**
 * Lấy toàn bộ tin nhắn trong 1 conversation
 * @param {string} convId 
 * @returns {Promise<Array>} [{role, message, created_at}, ...]
 */
async function getMessagesByConversation(convId) {
    try {
        const pool = await getPool();
        const conn = await pool.getConnection();
        try {
            const [rows] = await conn.query(
                'SELECT role, message, created_at FROM chat_messages WHERE conversation_id = ? ORDER BY created_at ASC',
                [convId]
            );
            conn.release();

            return rows.map(r => ({
                role: r.role,
                message: r.message,
                created_at: r.created_at.toISOString()
            }));
        } catch (e) {
            conn.release();
            throw e;
        }
    } catch (e) {
        console.error('❌ [getMessagesByConversation] Lỗi:', e.message);
        throw e;
    }
}

/**
 * Xóa khách vãng lai (cron job - gọi theo schedule)
 */
async function cleanupGuestUsers() {
    try {
        const pool = await getPool();
        const conn = await pool.getConnection();
        try {
            const [result] = await conn.query(
                'DELETE FROM chat_users WHERE is_guest = 1 AND created_at < DATE_SUB(NOW(), INTERVAL 3 DAY)'
            );
            conn.release();
            console.log(`✅ [Cleanup] Đã xóa ${result.affectedRows} khách vãng lai`);
            return result.affectedRows;
        } catch (e) {
            conn.release();
            throw e;
        }
    } catch (e) {
        console.error('❌ [cleanupGuestUsers] Lỗi:', e.message);
    }
}

/**
 * Lấy thống kê DB (cho admin)
 */
async function getDBStats() {
    try {
        const pool = await getPool();
        const conn = await pool.getConnection();
        try {
            const [convCount] = await conn.query('SELECT COUNT(*) as count FROM chat_conversations');
            const [msgCount] = await conn.query('SELECT COUNT(*) as count FROM chat_messages');
            const [convToday] = await conn.query('SELECT COUNT(*) as count FROM chat_conversations WHERE DATE(last_activity) = CURDATE()');
            const [msgToday] = await conn.query('SELECT COUNT(*) as count FROM chat_messages WHERE DATE(created_at) = CURDATE()');

            conn.release();

            return {
                totalConversations: convCount[0].count,
                totalMessages: msgCount[0].count,
                conversationsToday: convToday[0].count,
                messagesDay: msgToday[0].count
            };
        } catch (e) {
            conn.release();
            throw e;
        }
    } catch (e) {
        console.error('❌ [getDBStats] Lỗi:', e.message);
        throw e;
    }
}

module.exports = {
    // User
    getUserInfo,
    updateUserName,
    
    // Conversation
    createConversation,
    getConversationsByUser,
    updateConversationTitle,
    deleteConversation,
    
    // Message
    saveMessage,
    getMessagesByConversation,
    
    // Utilities
    cleanupGuestUsers,
    getDBStats
};
