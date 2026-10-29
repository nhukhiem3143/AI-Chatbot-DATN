// =====================================================
// middleware/authMiddleware.js
// Bảo vệ các route admin bằng JWT
// =====================================================

const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET;

function requireAuth(req, res, next) {
    // Lấy token từ header Authorization: Bearer <token>
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7)
        : null;

    if (!token) {
        return res.status(401).json({
            error: 'Unauthorized',
            message: 'Vui lòng đăng nhập để tiếp tục'
        });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.admin = decoded; // { id, username, iat, exp }
        next();
    } catch (err) {
        const message = err.name === 'TokenExpiredError'
            ? 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại'
            : 'Token không hợp lệ';
        return res.status(401).json({ error: 'Unauthorized', message });
    }
}

module.exports = { requireAuth };