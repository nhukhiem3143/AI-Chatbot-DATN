const express = require('express');
const router = express.Router();
const axios = require('axios');
const multer = require('multer');
const FormData = require('form-data');
const { requireAuth } = require('../middleware/authMiddleware');

const upload = multer({ storage: multer.memoryStorage() });
const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://ai-service:8000';

router.use(requireAuth); // Bắt buộc đăng nhập với quyền Admin

// ==========================================
// 1. QUẢN LÝ TÀI LIỆU RAG
// ==========================================

// GET /api/admin/documents
router.get('/documents', async (req, res) => {
    try {
        const response = await axios.get(`${AI_SERVICE_URL}/api/admin/documents`);
        res.json(response.data);
    } catch (error) {
        console.error("Lỗi lấy DS tài liệu:", error.message);
        res.status(500).json({ success: false, message: 'Không thể lấy danh sách từ AI Service' });
    }
});

// POST /api/admin/documents (Upload file)
router.post('/documents', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ success: false, message: 'Không tìm thấy file' });

        const formData = new FormData();
        formData.append('file', req.file.buffer, req.file.originalname);
        formData.append('category', req.body.category || 'Khác');

        const response = await axios.post(`${AI_SERVICE_URL}/api/admin/documents`, formData, {
            headers: { ...formData.getHeaders() },
            maxBodyLength: Infinity,
        });
        res.json(response.data);
    } catch (error) {
        console.error("Lỗi upload tài liệu:", error.response?.data || error.message);
        res.status(500).json(error.response?.data || { success: false, message: 'Lỗi upload' });
    }
});

// DELETE /api/admin/documents/:id
router.delete('/documents/:id', async (req, res) => {
    try {
        const response = await axios.delete(`${AI_SERVICE_URL}/api/admin/documents/${encodeURIComponent(req.params.id)}`);
        res.json(response.data);
    } catch (error) {
        res.status(500).json(error.response?.data || { success: false, message: 'Lỗi xóa tài liệu' });
    }
});

// POST /api/admin/documents/:id/reindex
router.post('/documents/:id/reindex', async (req, res) => {
    try {
        const response = await axios.post(`${AI_SERVICE_URL}/api/admin/documents/${encodeURIComponent(req.params.id)}/reindex`);
        res.json(response.data);
    } catch (error) {
        res.status(500).json(error.response?.data || { success: false, message: 'Lỗi reindex' });
    }
});

// ==========================================
// 2. CẤU HÌNH BOT
// ==========================================

// GET /api/admin/bot/config
router.get('/bot/config', async (req, res) => {
    try {
        const response = await axios.get(`${AI_SERVICE_URL}/api/admin/bot/config`);
        res.json(response.data);
    } catch (error) {
        console.error("Lỗi lấy cấu hình Bot:", error.message);
        res.status(500).json({ error: 'Lỗi lấy cấu hình Bot' });
    }
});

// POST /api/admin/bot/config
router.post('/bot/config', async (req, res) => {
    try {
        const response = await axios.post(`${AI_SERVICE_URL}/api/admin/bot/config`, req.body);
        res.json(response.data);
    } catch (error) {
        console.error("Lỗi cập nhật cấu hình Bot:", error.message);
        res.status(500).json({ error: 'Lỗi cập nhật cấu hình Bot' });
    }
});

module.exports = router;