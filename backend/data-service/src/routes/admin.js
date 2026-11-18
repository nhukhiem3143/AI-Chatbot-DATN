const express = require('express');
const router = express.Router();
const axios = require('axios');
const multer = require('multer');
const FormData = require('form-data');
const { requireAuth } = require('../middleware/authMiddleware');
const { getPool } = require('../config/database');

const upload = multer({ storage: multer.memoryStorage() });
const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://ai-service:8000';

router.use(requireAuth); // Bắt buộc đăng nhập với quyền Admin
const pool = getPool(); // Gọi hàm để lấy pool kết nối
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

// ==========================================
// 1. API QUẢN LÝ SINH VIÊN
// ==========================================
router.get('/students', async (req, res) => {
  try {
    const pool = await getPool();
    const [rows] = await pool.query(`
      SELECT ma_sv, ho_ten, ma_ctdt, nam_nhap_hoc, trang_thai 
      FROM sinh_vien 
      ORDER BY ma_sv ASC
      LIMIT 500
    `);
    res.json(rows);
  } catch (error) {
    console.error("Lỗi lấy danh sách sinh viên:", error);
    res.status(500).json({ message: "Lỗi Server: " + error.message });
  }
});

// ==========================================
// 2. API QUẢN LÝ NGƯỜI DÙNG
// ==========================================
router.get('/users', async (req, res) => {
  try {
    const pool = await getPool();
    const [rows] = await pool.query(`
      SELECT id, username, ho_ten, role, is_active, created_at 
      FROM admin_users 
      ORDER BY created_at DESC
    `);
    res.json(rows);
  } catch (error) {
    console.error("Lỗi lấy danh sách users:", error);
    res.status(500).json({ message: "Lỗi Server: " + error.message });
  }
});

router.put('/users/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { is_active } = req.body; // Đổi thành is_active
    
    const pool = await getPool();
    await pool.query(`UPDATE admin_users SET is_active = ? WHERE id = ?`, [is_active, id]);
    res.json({ success: true, message: "Cập nhật thành công" });
  } catch (error) {
    console.error("Lỗi cập nhật trạng thái user:", error);
    res.status(500).json({ message: "Lỗi Server: " + error.message });
  }
});

// ==========================================
// 3. API NHẬT KÝ GỌI API
// ==========================================
router.get('/logs', async (req, res) => {
  try {
    const pool = await getPool();
    const [rows] = await pool.query(`
      SELECT id, tool_name, arguments, response, status, created_at 
      FROM chat_api_logs 
      ORDER BY created_at DESC 
      LIMIT 200
    `);
    res.json(rows);
  } catch (error) {
    console.error("Lỗi lấy logs:", error);
    res.status(500).json({ message: "Lỗi Server: " + error.message });
  }
});

module.exports = router;