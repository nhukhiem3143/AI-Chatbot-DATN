const { getPool } = require('../config/database');
const { v4: uuidv4 } = require('uuid');

class ChatService {
    async saveMessage({ userId, maSv = null, message, role, conversationId = null, hoTen = null }) {
        const pool = await getPool();
        const conn = await pool.getConnection();
        try {
            const [userExists] = await conn.query('SELECT is_guest FROM chat_users WHERE user_id = ?', [userId]);
            if (userExists.length === 0) {
                const isGuest = maSv ? 0 : 1;
                const userType = maSv ? 'STUDENT' : 'GUEST';
                await conn.query('INSERT INTO chat_users (user_id, ma_sv, is_guest, user_type, created_at, last_seen) VALUES (?, ?, ?, ?, NOW(), NOW())', [userId, maSv, isGuest, userType]);
            } else {
                await conn.query('UPDATE chat_users SET last_seen = NOW() WHERE user_id = ?', [userId]);
                if (maSv && userExists[0].is_guest === 1) {
                    await conn.query('UPDATE chat_users SET ma_sv = ?, is_guest = 0, user_type = "STUDENT" WHERE user_id = ?', [maSv, userId]);
                }
            }
            if (hoTen) await conn.query('UPDATE chat_users SET ho_ten = ? WHERE user_id = ? AND (ho_ten IS NULL OR ho_ten = "")', [hoTen, userId]);

            let convId = conversationId;
            if (convId) {
                const [convExists] = await conn.query('SELECT conversation_id FROM chat_conversations WHERE conversation_id = ? AND user_id = ?', [convId, userId]);
                if (convExists.length > 0) {
                    await conn.query('UPDATE chat_conversations SET last_activity = NOW() WHERE conversation_id = ?', [convId]);
                } else {
                    // DÙNG LUÔN CONVID TỪ PYTHON GỬI SANG, KHÔNG SINH UUID MỚI
                    await conn.query('INSERT INTO chat_conversations (conversation_id, user_id, title, status, created_at, last_activity) VALUES (?, ?, "Hội thoại mới", "BOT", NOW(), NOW())', [convId, userId]);
                }
            } else {
                const [convLatest] = await conn.query('SELECT conversation_id FROM chat_conversations WHERE user_id = ? AND DATE(last_activity) = CURDATE() ORDER BY last_activity DESC LIMIT 1', [userId]);
                if (convLatest.length > 0) {
                    convId = convLatest[0].conversation_id;
                    await conn.query('UPDATE chat_conversations SET last_activity = NOW() WHERE conversation_id = ?', [convId]);
                } else {
                    convId = uuidv4();
                    await conn.query('INSERT INTO chat_conversations (conversation_id, user_id, title, status, created_at, last_activity) VALUES (?, ?, "Hội thoại mới", "BOT", NOW(), NOW())', [convId, userId]);
                }
            }

            const [result] = await conn.query('INSERT INTO chat_messages (conversation_id, role, message, created_at) VALUES (?, ?, ?, NOW())', [convId, role, message]);
            return { convId, messageId: result.insertId };
        } finally {
            conn.release();
        }
    }

    async requestHumanSupport(convId) {
        const pool = await getPool();
        await pool.query('UPDATE chat_conversations SET status = "WAITING_ADVISOR" WHERE conversation_id = ?', [convId]);
    }

    async getConversationsByUser(userId) {
        const pool = await getPool();
        const [rows] = await pool.query('SELECT conversation_id, title, last_activity FROM chat_conversations WHERE user_id = ? ORDER BY last_activity DESC', [userId]);
        return rows.map(r => ({ 
            conversation_id: r.conversation_id, 
            title: r.title || 'Hội thoại', 
            last_activity: r.last_activity ? r.last_activity.toISOString().split('T')[0] : '' 
        }));
    }

    async getMessagesByConversation(convId) {
        const pool = await getPool();
        const [rows] = await pool.query('SELECT role, message, created_at FROM chat_messages WHERE conversation_id = ? ORDER BY created_at ASC', [convId]);
        return rows.map(r => ({ role: r.role, message: r.message, created_at: r.created_at.toISOString() }));
    }
}
module.exports = new ChatService();