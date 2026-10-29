// services/authService.js
// Xác thực admin – bcrypt + prepared statement (MySQL)

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { getPool } = require('../config/database');

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN;

if (!JWT_SECRET || !JWT_EXPIRES_IN) {
    console.error('CRITICAL ERROR: Thiếu JWT_SECRET hoặc JWT_EXPIRES_IN trong .env');
    process.exit(1);
}

class AuthService {
    // Đăng nhập
    async login(username, password) {
        if (!username || !password) {
            throw { status: 400, message: 'Vui lòng nhập đủ tài khoản và mật khẩu' };
        }

        const pool = await getPool();
        const [rows] = await pool.execute(`
            SELECT id, username, password_hash, is_active
            FROM admin_users
            WHERE username = ?
        `, [username]);

        const user = rows[0];
        const GENERIC_ERROR = { status: 401, message: 'Tài khoản hoặc mật khẩu không đúng' };

        if (!user) throw GENERIC_ERROR;
        if (!user.is_active) throw { status: 403, message: 'Tài khoản đã bị vô hiệu hóa' };

        const passwordMatch = await bcrypt.compare(password, user.password_hash);
        if (!passwordMatch) throw GENERIC_ERROR;

        await pool.execute(`
            UPDATE admin_users SET last_login = NOW() WHERE id = ?
        `, [user.id]);

        const token = jwt.sign(
            { id: user.id, username: user.username },
            JWT_SECRET,
            { expiresIn: JWT_EXPIRES_IN }
        );

        return { token, username: user.username, expires_in: JWT_EXPIRES_IN };
    }

    // Đổi mật khẩu
    async changePassword(adminId, currentPassword, newPassword) {
        const pool = await getPool();

        const [rows] = await pool.execute(`
            SELECT password_hash FROM admin_users WHERE id = ?
        `, [adminId]);

        const user = rows[0];
        if (!user) throw { status: 404, message: 'Không tìm thấy tài khoản' };

        const match = await bcrypt.compare(currentPassword, user.password_hash);
        if (!match) throw { status: 401, message: 'Mật khẩu hiện tại không đúng' };

        const newHash = await bcrypt.hash(newPassword, 12);

        await pool.execute(`
            UPDATE admin_users SET password_hash = ? WHERE id = ?
        `, [newHash, adminId]);
    }

    // Tiện ích: hash password khi tạo tài khoản admin
    async hashPassword(plainPassword) {
        return bcrypt.hash(plainPassword, 12);
    }
}

module.exports = new AuthService();
