const express = require('express');
const router = express.Router();
const advisorService = require('../services/advisorService');
const academicService = require('../services/academicService');
const { requireAuth } = require('../middleware/authMiddleware');

// Bắt buộc phải có token Admin/Cố vấn
router.use(requireAuth);

// 1. Lấy danh sách sinh viên đang chờ
router.get('/queue', async (req, res) => {
    try {
        const data = await advisorService.getWaitingQueue();
        res.json({ success: true, data });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// 2. Tiếp nhận phiên chat
router.post('/accept/:conversation_id', async (req, res) => {
    try {
        await advisorService.acceptChat(req.params.conversation_id, req.admin.id);
        res.json({ success: true, message: 'Đã nhận phiên chat' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// 3. Xem hồ sơ sinh viên (Cho cố vấn)
router.get('/student/:ma_sv/profile', async (req, res) => {
    try {
        const data = await academicService.getStudentOverview(req.params.ma_sv);
        res.json({ success: true, data });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

module.exports = router;