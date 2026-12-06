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
console.log("✅ [Admin Router] Đã load file admin.js và áp dụng requireAuth");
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
// 1.5. API QUẢN LÝ ĐIỂM SINH VIÊN
// ==========================================
const GRADE_SELECT = `
  SELECT 
    CONCAT(kq.ma_sv, '|', kq.ma_lop_hp, '|', kq.lan_hoc) AS id,
    kq.ma_sv, kq.ma_lop_hp, kq.lan_hoc,
    lhp.ma_mon, mh.ten_mon, mh.so_tin_chi,
    mh.ty_le_diem_thanh_phan, mh.ty_le_diem_thi,
    kq.hoc_ky, kq.nam_hoc,
    kq.diem_thanh_phan, kq.diem_thi, kq.diem_cuoi,
    kq.diem_chu, kq.diem_so, kq.trang_thai
  FROM ket_qua_hoc_tap kq
  JOIN lop_hoc_phan lhp ON kq.ma_lop_hp = lhp.ma_lop_hp
  JOIN mon_hoc mh ON lhp.ma_mon = mh.ma_mon
`;

// GET /api/admin/grades?ma_sv=...
router.get('/grades', async (req, res) => {
  try {
    const { ma_sv } = req.query;
    const pool = await getPool();

    let sql = GRADE_SELECT;
    const params = [];
    if (ma_sv) {
      sql += ` WHERE kq.ma_sv = ?`;
      params.push(ma_sv);
    }
    sql += ` ORDER BY kq.nam_hoc DESC, kq.hoc_ky DESC, lhp.ma_mon ASC`;

    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (error) {
    console.error('Lỗi lấy danh sách điểm:', error);
    res.status(500).json({ message: 'Lỗi Server: ' + error.message });
  }
});

// Helper: tính điểm cuối + chữ + hệ 4 + trạng thái theo thang 40/60
function computeFinalGrade(tp, thi, ratioTp, ratioThi) {
  if (tp === null || thi === null) {
    return {
      diem_cuoi: null,
      diem_chu: null,
      diem_so: null,
      trang_thai: 'Đang học',
    };
  }
  const dc = Math.round((tp * ratioTp / 100 + thi * ratioThi / 100) * 100) / 100;
  let chu, so;
  if (dc >= 9.0) { chu = 'A+'; so = 4.0; }
  else if (dc >= 8.5) { chu = 'A'; so = 3.7; }
  else if (dc >= 8.0) { chu = 'B+'; so = 3.5; }
  else if (dc >= 7.0) { chu = 'B'; so = 3.0; }
  else if (dc >= 6.5) { chu = 'C+'; so = 2.5; }
  else if (dc >= 5.5) { chu = 'C'; so = 2.0; }
  else if (dc >= 5.0) { chu = 'D+'; so = 1.5; }
  else if (dc >= 4.0) { chu = 'D'; so = 1.0; }
  else { chu = 'F'; so = 0; }
  return {
    diem_cuoi: dc,
    diem_chu: chu,
    diem_so: so,
    trang_thai: dc >= 4.0 ? 'Đạt' : 'Không đạt',
  };
}

// PUT /api/admin/grades
router.put('/grades', async (req, res) => {
  try {
    const { ma_sv, ma_lop_hp, lan_hoc, diem_thanh_phan = null, diem_thi = null } = req.body;

    if (!ma_sv || !ma_lop_hp || lan_hoc === undefined) {
      return res.status(400).json({ message: 'Thiếu thông tin định danh bản ghi điểm' });
    }

    const isValid = (v) => v === null || (typeof v === 'number' && v >= 0 && v <= 10);
    if (!isValid(diem_thanh_phan) || !isValid(diem_thi) ||
      (diem_thanh_phan === null && diem_thi === null)) {
      return res.status(400).json({ message: 'Điểm phải là số trong khoảng 0 – 10' });
    }

    const pool = await getPool();
    const key = [ma_sv, ma_lop_hp, lan_hoc];

    // Bước 1: cập nhật điểm thô (COALESCE giữ nguyên điểm không gửi)
    const [result] = await pool.query(
      `UPDATE ket_qua_hoc_tap
       SET diem_thanh_phan = COALESCE(?, diem_thanh_phan),
           diem_thi = COALESCE(?, diem_thi),
           ngay_cap_nhat = NOW()
       WHERE ma_sv = ? AND ma_lop_hp = ? AND lan_hoc = ?`,
      [diem_thanh_phan, diem_thi, ...key]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Không tìm thấy bản ghi điểm để cập nhật' });
    }

    // Bước 2: đọc lại kèm tỷ lệ từ mon_hoc
    const [rows] = await pool.query(
      `${GRADE_SELECT} WHERE kq.ma_sv = ? AND kq.ma_lop_hp = ? AND kq.lan_hoc = ?`,
      key
    );
    const r = rows[0];

    // Bước 3: tính điểm cuối / chữ / hệ 4 / trạng thái theo thang 40/60
    const final = computeFinalGrade(
      r.diem_thanh_phan === null ? null : Number(r.diem_thanh_phan),
      r.diem_thi === null ? null : Number(r.diem_thi),
      Number(r.ty_le_diem_thanh_phan),
      Number(r.ty_le_diem_thi),
    );

    await pool.query(
      `UPDATE ket_qua_hoc_tap
       SET diem_cuoi = ?, diem_chu = ?, diem_so = ?, trang_thai = ?, ngay_cap_nhat = NOW()
       WHERE ma_sv = ? AND ma_lop_hp = ? AND lan_hoc = ?`,
      [final.diem_cuoi, final.diem_chu, final.diem_so, final.trang_thai, ...key]
    );

    Object.assign(r, final);

    res.json({ success: true, message: 'Cập nhật điểm thành công', grade: r });
  } catch (error) {
    console.error('Lỗi cập nhật điểm:', error);
    res.status(500).json({ message: 'Lỗi Server: ' + error.message });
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

// ==========================================
// 4. API DASHBOARD
// ==========================================
const TZ = '+07:00';   // múi giờ hiển thị (DB đang lưu UTC)
const TZ_H = 7;
const LOCAL = (col) => `CONVERT_TZ(${col}, '+00:00', '${TZ}')`;

async function safeQuery(pool, sql, params = []) {
  try {
    const [rows] = await pool.query(sql, params);
    return rows;
  } catch (e) {
    console.error('[dashboard] Lỗi query:', e.message);
    return [];
  }
}

async function checkService(name, fn) {
  const t0 = Date.now();
  try {
    await fn();
    const ms = Date.now() - t0;
    return { name, status: ms > 1500 ? 'warn' : 'ok', latency: ms, uptime: 100, note: 'Phản hồi bình thường' };
  } catch (e) {
    return { name, status: 'down', latency: Date.now() - t0, uptime: 0, note: e.message };
  }
}

// GET /api/admin/dashboard
router.get('/dashboard', async (req, res) => {
  try {
    const pool = await getPool();

    // Số câu hỏi / câu trả lời theo ngày (30 ngày gần nhất)
    const msgRows = await safeQuery(pool, `
      SELECT DATE_FORMAT(${LOCAL('created_at')}, '%Y-%m-%d') AS d,
             SUM(role = 'user') AS questions,
             SUM(role = 'assistant') AS answered
      FROM chat_messages
      WHERE created_at >= NOW() - INTERVAL 31 DAY
      GROUP BY d`);

    // Hội thoại có cố vấn tham gia, theo ngày
    const escRows = await safeQuery(pool, `
      SELECT DATE_FORMAT(${LOCAL('last_activity')}, '%Y-%m-%d') AS d, COUNT(*) AS n
      FROM chat_conversations
      WHERE (status IN ('WAITING_ADVISOR', 'ADVISOR_ACTIVE') OR advisor_id IS NOT NULL)
        AND last_activity >= NOW() - INTERVAL 31 DAY
      GROUP BY d`);

    // Khung giờ
    const hourRows = await safeQuery(pool, `
      SELECT HOUR(${LOCAL('created_at')}) AS h, COUNT(*) AS value
      FROM chat_messages
      WHERE role = 'user' AND created_at >= NOW() - INTERVAL 30 DAY
      GROUP BY h ORDER BY h`);

    // Đang online = người dùng có hoạt động trong 15 phút gần nhất
    const onlineRows = await safeQuery(pool,
      `SELECT COUNT(*) AS n FROM chat_users WHERE last_seen >= NOW() - INTERVAL 15 MINUTE`);

    const convRows = await safeQuery(pool, `SELECT COUNT(*) AS n FROM chat_conversations`);

    // Sinh viên (đã đăng nhập) từng dùng chatbot
    const stuRows = await safeQuery(pool, `
      SELECT COUNT(DISTINCT u.ma_sv) AS n
      FROM chat_users u
      JOIN chat_conversations c ON c.user_id = u.user_id
      WHERE u.ma_sv IS NOT NULL`);

    // Đánh giá hữu ích (chat_feedbacks: 1 = like, -1 = dislike)
    const fbRows = await safeQuery(pool, `
      SELECT SUM(rating = 1) AS up, COUNT(*) AS total FROM chat_feedbacks`);

    const services = await Promise.all([
      checkService('Database (MySQL)', () => pool.query('SELECT 1')),
      checkService('AI Service', () => axios.get(`${AI_SERVICE_URL}/health`, { timeout: 3000 })),
    ]);

    // Dựng đủ 30 ngày (ngày không có dữ liệu = 0) để nút 7/14/30 ngày đúng
    const qMap = Object.fromEntries(msgRows.map((r) => [r.d, r]));
    const eMap = Object.fromEntries(escRows.map((r) => [r.d, r]));
    const nowLocal = Date.now() + TZ_H * 3600e3;
    const days = Array.from({ length: 30 }, (_, i) =>
      new Date(nowLocal - (29 - i) * 86400e3).toISOString().slice(0, 10));

    const daily = days.map((k) => ({
      date: `${k.slice(8, 10)}/${k.slice(5, 7)}`,
      questions: Number(qMap[k]?.questions || 0),
      botAnswered: Number(qMap[k]?.answered || 0),
      escalated: Number(eMap[k]?.n || 0),
      avgMs: 0, // chưa lưu độ trễ
    }));

    const fb = fbRows[0] || {};
    const helpfulRate = Number(fb.total) > 0 ? Math.round((Number(fb.up) / Number(fb.total)) * 100) : 0;
    const online = Number(onlineRows[0]?.n || 0);

    res.json({
      daily,
      topics: [], // chưa lưu intent
      hours: hourRows.map((r) => ({ label: `${r.h}h`, value: Number(r.value) })),
      services,
      online,
      onlineCount: online,
      helpfulRate,
      feedbackCount: Number(fb.total || 0),
      totalConversations: Number(convRows[0]?.n || 0),
      totalStudentsUsed: Number(stuRows[0]?.n || 0),
    });
  } catch (error) {
    console.error('Lỗi dashboard:', error);
    res.status(500).json({ message: 'Lỗi Server: ' + error.message });
  }
});

// ==========================================
// 5. API LẤY DANH SÁCH FEEDBACK (DISLIKE)
// ==========================================
router.get('/feedbacks', async (req, res) => {
  console.log("🎯 [Admin Router] Đã đi vào route /feedbacks thành công!");
  try {
    const pool = await getPool();

    // Query lấy các đánh giá dislike (-1)
    // Kèm theo câu trả lời của bot và câu hỏi của user ngay trước đó
    const [rows] = await pool.query(`
      SELECT 
        f.id AS feedback_id,
        f.rating,
        m.message_id,
        m.message AS bot_answer,
        m.created_at AS answer_time,
        c.conversation_id,
        (
          SELECT message 
          FROM chat_messages 
          WHERE conversation_id = c.conversation_id 
            AND role = 'user' 
            AND created_at <= m.created_at
          ORDER BY created_at DESC LIMIT 1
        ) AS user_question
      FROM chat_feedbacks f
      JOIN chat_messages m ON m.message_id = f.message_id
      JOIN chat_conversations c ON c.conversation_id = m.conversation_id
      WHERE f.rating = -1
      ORDER BY m.created_at DESC
      LIMIT 100
    `);

    res.json(rows);
  } catch (error) {
    console.error("Lỗi lấy danh sách feedback:", error);
    res.status(500).json({ message: "Lỗi Server: " + error.message });
  }
});

module.exports = router;