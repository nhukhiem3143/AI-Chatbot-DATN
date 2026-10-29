// =====================================================
// routes/auth.js
// Route xác thực admin
// =====================================================

const express = require('express');
const router = express.Router();
const authService = require('../services/authService');
const { requireAuth } = require('../middleware/authMiddleware');

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/login
// Body: { username, password }
// ─────────────────────────────────────────────────────────────────────────────
router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        const result = await authService.login(username, password);
        res.json({ success: true, ...result });
    } catch (err) {
        const status = err.status || 500;
        const message = err.message || 'Lỗi server';
        res.status(status).json({ error: true, message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/auth/me  (yêu cầu đăng nhập)
// Kiểm tra token còn hợp lệ không
// ─────────────────────────────────────────────────────────────────────────────
router.get('/me', requireAuth, (req, res) => {
    res.json({ success: true, admin: req.admin });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/logout
// JWT là stateless – client xoá token. Endpoint này để FE gọi rõ ràng.
// ─────────────────────────────────────────────────────────────────────────────
router.post('/logout', requireAuth, (req, res) => {
    res.json({ success: true, message: 'Đã đăng xuất' });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/change-password  (yêu cầu đăng nhập)
// Body: { current_password, new_password }
// Xác minh mật khẩu cũ bằng bcrypt – không bao giờ so sánh trong SQL
// ─────────────────────────────────────────────────────────────────────────────
router.post('/change-password', requireAuth, async (req, res) => {
    try {
        const { current_password, new_password } = req.body;

        if (!current_password || !new_password) {
            return res.status(400).json({ message: 'Vui lòng nhập đầy đủ thông tin' });
        }
        if (new_password.length < 8) {
            return res.status(400).json({ message: 'Mật khẩu mới phải có ít nhất 8 ký tự' });
        }

        await authService.changePassword(req.admin.id, current_password, new_password);
        res.json({ success: true, message: 'Đổi mật khẩu thành công' });
    } catch (err) {
        const status = err.status || 500;
        res.status(status).json({ error: true, message: err.message || 'Lỗi server' });
    }
});

module.exports = router;