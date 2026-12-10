const mysql = require('mysql2/promise');


// Bắt buộc phải có cấu hình DB
if (!process.env.DB_USER || !process.env.DB_PASSWORD) {
    console.error("\x1b[31m%s\x1b[0m", 'CRITICAL ERROR: Thiếu cấu hình DB trong file .env');
    process.exit(1); // Dừng server ngay lập tức
}
const config = {
    host: process.env.DB_SERVER,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: parseInt(process.env.DB_PORT),
    allowPublicKeyRetrieval: true,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
};

let pool = null;

/**
 * Lấy connection pool
 * @returns {Promise<mysql.Pool>}
 */
async function getPool() {
    if (!pool) {
        pool = mysql.createPool(config);
        console.log("\x1b[32m%s\x1b[0m", '✓ Đã kết nối MySQL');
    }
    return pool;
}

async function closePool() {
    if (pool) {
        await pool.end();
        pool = null;
        console.log("\x1b[31m%s\x1b[0m", '✓ Đã đóng kết nối MySQL');
    }
}

module.exports = {
    mysql,
    getPool,
    closePool,
    config
};