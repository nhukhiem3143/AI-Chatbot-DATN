const { getPool } = require('../config/database');

const apiLogger = (req, res, next) => {
    if (req.method !== 'GET' || !req.path.startsWith('/student/')) {
        return next();
    }

    const originalJson = res.json;

    res.json = function (data) {
        (async () => {
            try {
                const pool = await getPool();
                
                let message_id = req.headers['x-message-id'];

                // Nếu không có header, thử lấy từ DB
                if (!message_id) {
                    const [rows] = await pool.query('SELECT MAX(message_id) as max_id FROM chat_messages');
                    message_id = rows[0]?.max_id || null; // Nếu rỗng thì gán null
                }

                const tool_name = req.path.split('/').pop() || 'unknown';
                const args = JSON.stringify(req.params || {});
                const response_data = JSON.stringify(data).substring(0, 5000);
                const status = res.statusCode >= 400 ? 'FAILED' : 'SUCCESS';

                // Chèn log (message_id có thể null)
                await pool.query(`
                    INSERT INTO chat_api_logs (message_id, tool_name, arguments, response, status)
                    VALUES (?, ?, ?, ?, ?)
                `, [message_id, tool_name, args, response_data, status]);
                
                console.log(`✅ Đã ghi log API: ${tool_name}`);
                
            } catch (e) {
                console.error("❌ Lỗi ghi log:", e.message); 
            }
        })();

        return originalJson.call(this, data);
    };

    next();
};

module.exports = apiLogger;