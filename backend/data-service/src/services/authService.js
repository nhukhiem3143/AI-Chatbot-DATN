const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { getPool } = require('../config/database');

const JWT_SECRET = process.env.JWT_SECRET || 'your_super_secret_key';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1d';

class AuthService {
    async login(username, password) {
        const pool = await getPool();
        const [rows] = await pool.execute(`SELECT id, username, password_hash, is_active, role FROM admin_users WHERE username = ?`, [username]);
        const user = rows[0];
        if (!user) throw { status: 401, message: 'Sai tài khoản hoặc mật khẩu' };
        if (!user.is_active) throw { status: 403, message: 'Tài khoản bị khóa' };

        const match = await bcrypt.compare(password, user.password_hash);
        if (!match) throw { status: 401, message: 'Sai tài khoản hoặc mật khẩu' };

        await pool.execute(`UPDATE admin_users SET last_login = NOW() WHERE id = ?`, [user.id]);
        const token = jwt.sign({ id: user.id, username: user.username, role: user.role }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
        return { token, username: user.username, role: user.role };
    }

    async studentLogin(ma_sv, password) {
        const pool = await getPool();
        const [rows] = await pool.execute(`SELECT ma_sv, ho_ten, password_hash, is_active FROM sinh_vien WHERE ma_sv = ?`, [ma_sv]);
        const student = rows[0];
        if (!student) throw { status: 401, message: 'Sai mã SV hoặc mật khẩu' };
        if (!student.is_active) throw { status: 403, message: 'Tài khoản bị khóa' };

        const hashedPassword = crypto.createHash('sha256').update(password).digest('hex');
        if (hashedPassword !== student.password_hash) throw { status: 401, message: 'Sai mã SV hoặc mật khẩu' };

        await pool.execute(`UPDATE sinh_vien SET last_login = NOW() WHERE ma_sv = ?`, [student.ma_sv]);
        const token = jwt.sign({ ma_sv: student.ma_sv, ho_ten: student.ho_ten, role: 'STUDENT' }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
        return { token, ma_sv: student.ma_sv, ho_ten: student.ho_ten };
    }
}
module.exports = new AuthService();