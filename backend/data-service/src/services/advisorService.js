/**
 * advisorService.js  (BACKEND - Node/Express, CommonJS, mysql2/promise)
 * Đặt tại: src/services/advisorService.js
 *
 * Chat trực tiếp Sinh viên <-> Cố vấn (bảng advisor_messages), tách khỏi chat bot.
 *  - Sinh viên bấm "Chuyển cho cố vấn" ở tin nhắn bot  => câu hỏi + câu trả lời của bot
 *    được CHUYỂN TIẾP vào luồng chat với cố vấn (không đổi trạng thái chat bot).
 *  - Cố vấn thấy danh sách sinh viên (kiểu Zalo): tin mới lên đầu + số tin chưa đọc.
 *
 * Gắn vào server:  app.use('/api/chatbot', require('./src/routes/advisorChat'))
 *   - `db`          : { query(sql, params) } trả [rows|result, fields] (mysql2/promise)
 *   - `requireAdmin`: middleware gán req.user = { id, role: 'ADMIN' | 'ADVISOR' }
 */
const express = require('express');

const httpError = (status, message) => Object.assign(new Error(message), { status });

// Ngưỡng cảnh báo học vụ theo GPA tích lũy (chỉnh theo quy chế trường)
const GPA_WARNING = 2.0;

/* ======================================================================
 * Học tập: GPA, tín chỉ, môn nợ, lịch sử GPA (dữ liệu thật)
 * ====================================================================== */
async function loadAcademics(db, maSvList) {
  const out = new Map();
  if (!maSvList.length) return out;

  const [gpaRows] = await db.query(
    `SELECT ma_sv, nam_hoc, hoc_ky, gpa_hoc_ky, gpa_tich_luy, tong_tin_chi_dat
       FROM gpa_sinh_vien
      WHERE ma_sv IN (?)
      ORDER BY ma_sv, nam_hoc ASC, hoc_ky ASC`,
    [maSvList],
  );
  // Môn nợ = môn đã từng Trượt và chưa có lần nào Đạt
  const [debtRows] = await db.query(
    `SELECT kq.ma_sv, COUNT(DISTINCT lhp.ma_mon) AS debts
       FROM ket_qua_hoc_tap kq
       JOIN lop_hoc_phan lhp ON lhp.ma_lop_hp = kq.ma_lop_hp
      WHERE kq.ma_sv IN (?) AND kq.trang_thai = 'Trượt'
        AND NOT EXISTS (
          SELECT 1 FROM ket_qua_hoc_tap k2
            JOIN lop_hoc_phan l2 ON l2.ma_lop_hp = k2.ma_lop_hp
           WHERE k2.ma_sv = kq.ma_sv AND l2.ma_mon = lhp.ma_mon AND k2.trang_thai = 'Đạt')
      GROUP BY kq.ma_sv`,
    [maSvList],
  );

  for (const id of maSvList) {
    out.set(id, { gpa: null, credits: null, debts: 0, warning: null, gpaHistory: [] });
  }
  for (const r of gpaRows) {
    const a = out.get(r.ma_sv);
    if (r.gpa_hoc_ky != null) a.gpaHistory.push(Number(r.gpa_hoc_ky));
    a.gpa = r.gpa_tich_luy != null ? Number(r.gpa_tich_luy) : a.gpa;
    a.credits = r.tong_tin_chi_dat != null ? Number(r.tong_tin_chi_dat) : a.credits;
  }
  for (const r of debtRows) out.get(r.ma_sv).debts = Number(r.debts);
  for (const a of out.values()) {
    a.warning = a.gpa == null ? null : a.gpa < GPA_WARNING ? 'Cảnh báo học vụ' : 'Không';
  }
  return out;
}

/* ======================================================================
 * Phía sinh viên
 * ====================================================================== */
const mapMsg = (m) => ({
  id: String(m.id),
  sender: m.sender,
  kind: m.kind,
  content: m.content,
  refQuestion: m.ref_question,
  at: m.created_at,
  read: !!m.read_at,
});

async function getStudent(db, maSv) {
  const [rows] = await db.query(
    `SELECT sv.ma_sv, sv.ho_ten, sv.advisor_id, a.ho_ten AS advisor_name
       FROM sinh_vien sv LEFT JOIN admin_users a ON a.id = sv.advisor_id
      WHERE sv.ma_sv = ?`,
    [maSv],
  );
  if (!rows[0]) throw httpError(404, 'Không tìm thấy sinh viên');
  return rows[0];
}

/** Luồng chat của sinh viên với cố vấn; mở trang = đã đọc tin của cố vấn */
async function studentThread(db, maSv) {
  const sv = await getStudent(db, maSv);
  await db.query(
    `UPDATE advisor_messages SET read_at = NOW()
      WHERE ma_sv = ? AND sender = 'advisor' AND read_at IS NULL`,
    [maSv],
  );
  const [rows] = await db.query(
    `SELECT id, sender, kind, content, ref_question, created_at, read_at
       FROM (SELECT * FROM advisor_messages WHERE ma_sv = ? ORDER BY id DESC LIMIT 300) t
      ORDER BY id ASC`,
    [maSv],
  );
  return {
    advisor: sv.advisor_id ? { id: sv.advisor_id, name: sv.advisor_name || 'Cố vấn học tập' } : null,
    messages: rows.map(mapMsg),
  };
}

async function studentUnread(db, maSv) {
  const [rows] = await db.query(
    `SELECT COUNT(*) AS n FROM advisor_messages
      WHERE ma_sv = ? AND sender = 'advisor' AND read_at IS NULL`,
    [maSv],
  );
  return { unread: Number(rows[0].n) || 0 };
}

async function studentSend(db, maSv, text) {
  const body = String(text || '').trim();
  if (!body) throw httpError(400, 'Nội dung trống');
  const sv = await getStudent(db, maSv);
  if (!sv.advisor_id) throw httpError(400, 'Bạn chưa được phân công cố vấn');
  const [ins] = await db.query(
    `INSERT INTO advisor_messages (ma_sv, advisor_id, sender, kind, content)
     VALUES (?, ?, 'student', 'text', ?)`,
    [maSv, sv.advisor_id, body],
  );
  return { id: String(ins.insertId) };
}

/**
 * "Chuyển cho cố vấn": chuyển tiếp câu trả lời của bot (kèm câu hỏi của sinh viên)
 * vào luồng chat với cố vấn. KHÔNG đổi trạng thái / không chen vào chat với bot.
 */
async function escalate(db, { userId, conversationId, messageId }) {
  const [rows] = await db.query(
    `SELECT c.conversation_id, c.user_id, u.ma_sv
       FROM chat_conversations c
       JOIN chat_users u ON u.user_id = c.user_id
      WHERE c.conversation_id = ?`,
    [conversationId],
  );
  const conv = rows[0];
  if (!conv) throw httpError(404, 'Không tìm thấy hội thoại');
  if (userId && conv.user_id !== userId) throw httpError(403, 'Không có quyền');
  if (!conv.ma_sv) throw httpError(400, 'Cần đăng nhập tài khoản sinh viên');

  const sv = await getStudent(db, conv.ma_sv);
  if (!sv.advisor_id) throw httpError(400, 'Bạn chưa được phân công cố vấn');

  // Tin nhắn bot cần chuyển tiếp (không truyền id thì lấy tin bot gần nhất)
  const [botRows] = messageId
    ? await db.query(
        `SELECT message_id, message, created_at FROM chat_messages
          WHERE message_id = ? AND conversation_id = ?`,
        [messageId, conversationId],
      )
    : await db.query(
        `SELECT message_id, message, created_at FROM chat_messages
          WHERE conversation_id = ? AND role NOT IN ('user', 'advisor')
          ORDER BY created_at DESC, message_id DESC LIMIT 1`,
        [conversationId],
      );
  const bot = botRows[0];
  if (!bot) throw httpError(404, 'Không tìm thấy tin nhắn cần chuyển');

  // Tránh chuyển trùng cùng một tin
  const [dup] = await db.query(
    `SELECT id FROM advisor_messages WHERE ref_message_id = ? AND kind = 'forward' LIMIT 1`,
    [bot.message_id],
  );
  if (dup[0]) return { ok: true, duplicated: true };

  // Câu hỏi của sinh viên ngay trước câu trả lời đó
  const [qRows] = await db.query(
    `SELECT message FROM chat_messages
      WHERE conversation_id = ? AND role = 'user'
        AND (created_at < ? OR (created_at = ? AND message_id < ?))
      ORDER BY created_at DESC, message_id DESC LIMIT 1`,
    [conversationId, bot.created_at, bot.created_at, bot.message_id],
  );

  await db.query(
    `INSERT INTO advisor_messages
       (ma_sv, advisor_id, sender, kind, content, ref_question, ref_conversation_id, ref_message_id)
     VALUES (?, ?, 'student', 'forward', ?, ?, ?, ?)`,
    [conv.ma_sv, sv.advisor_id, bot.message, qRows[0]?.message ?? null, conversationId, bot.message_id],
  );
  return { ok: true };
}

/** Thích / không thích; value = null thì xoá đánh giá */
async function setFeedback(db, { userId, conversationId, messageId, value }) {
  const [rows] = await db.query(
    `SELECT m.message_id, c.user_id
       FROM chat_messages m
       JOIN chat_conversations c ON c.conversation_id = m.conversation_id
      WHERE m.message_id = ? AND c.conversation_id = ?`,
    [messageId, conversationId],
  );
  if (!rows[0]) throw httpError(404, 'Không tìm thấy tin nhắn');
  if (userId && rows[0].user_id !== userId) throw httpError(403, 'Không có quyền');

  await db.query('DELETE FROM chat_feedbacks WHERE message_id = ?', [messageId]);
  if (value === 'up' || value === 'down') {
    await db.query('INSERT INTO chat_feedbacks (message_id, rating) VALUES (?, ?)', [
      messageId,
      value === 'up' ? 1 : -1,
    ]);
  }
  return { ok: true };
}

/** message_id / role / rating theo thứ tự thời gian (để frontend gắn id thật) */
async function listMessageMeta(db, conversationId) {
  const [rows] = await db.query(
    `SELECT m.message_id, m.role,
            (SELECT f.rating FROM chat_feedbacks f
              WHERE f.message_id = m.message_id ORDER BY f.id DESC LIMIT 1) AS rating
       FROM chat_messages m
      WHERE m.conversation_id = ?
      ORDER BY m.created_at ASC, m.message_id ASC`,
    [conversationId],
  );
  return rows.map((r) => ({
    message_id: String(r.message_id),
    role: r.role,
    rating: r.rating == null ? null : Number(r.rating),
  }));
}

/* ======================================================================
 * Phía cố vấn
 * ====================================================================== */
const scopeSql = (advisor) =>
  advisor.role === 'ADMIN' ? { sql: '1=1', params: [] } : { sql: 'sv.advisor_id = ?', params: [advisor.id] };

async function assertStudent(db, advisor, maSv) {
  const [rows] = await db.query(
    `SELECT sv.ma_sv, sv.ho_ten, sv.email, sv.sdt, sv.trang_thai, sv.nam_nhap_hoc,
            sv.ma_ctdt, sv.ma_lop, sv.advisor_id, l.ten_lop
       FROM sinh_vien sv LEFT JOIN lop_sinh_hoat l ON l.ma_lop = sv.ma_lop
      WHERE sv.ma_sv = ?`,
    [maSv],
  );
  const sv = rows[0];
  if (!sv) throw httpError(404, 'Không tìm thấy sinh viên');
  if (advisor.role !== 'ADMIN' && sv.advisor_id !== advisor.id) throw httpError(403, 'Sinh viên không thuộc bạn phụ trách');
  return sv;
}

const preview = (r) => {
  if (r.last_kind === 'forward') return 'Đã chuyển tiếp câu trả lời của bot';
  const t = String(r.last_content || '').replace(/\s+/g, ' ').trim();
  return t.length > 70 ? `${t.slice(0, 70)}…` : t;
};

/** Danh sách sinh viên kiểu Zalo: có tin mới nhất lên đầu, kèm số tin chưa đọc */
async function listContacts(db, advisor) {
  const sc = scopeSql(advisor);
  const [rows] = await db.query(
    `SELECT sv.ma_sv, sv.ho_ten, sv.ma_lop, l.ten_lop,
            lm.sender AS last_sender, lm.kind AS last_kind, lm.content AS last_content,
            lm.created_at AS last_at,
            (SELECT COUNT(*) FROM advisor_messages x
              WHERE x.ma_sv = sv.ma_sv AND x.sender = 'student' AND x.read_at IS NULL) AS unread
       FROM sinh_vien sv
       LEFT JOIN lop_sinh_hoat l ON l.ma_lop = sv.ma_lop
       LEFT JOIN advisor_messages lm
              ON lm.id = (SELECT MAX(id) FROM advisor_messages WHERE ma_sv = sv.ma_sv)
      WHERE ${sc.sql}
      ORDER BY lm.created_at DESC, sv.ho_ten ASC
      LIMIT 2000`,
    sc.params,
  );
  return rows.map((r) => ({
    maSv: r.ma_sv,
    hoTen: r.ho_ten,
    maLop: r.ma_lop,
    tenLop: r.ten_lop,
    lastContent: r.last_at ? preview(r) : '',
    lastSender: r.last_sender,
    lastAt: r.last_at,
    unread: Number(r.unread) || 0,
  }));
}

/** Mở chat với 1 sinh viên: đánh dấu đã đọc, trả tin nhắn + hồ sơ */
async function chatDetail(db, advisor, maSv) {
  const sv = await assertStudent(db, advisor, maSv);
  await db.query(
    `UPDATE advisor_messages SET read_at = NOW()
      WHERE ma_sv = ? AND sender = 'student' AND read_at IS NULL`,
    [maSv],
  );
  const [rows] = await db.query(
    `SELECT id, sender, kind, content, ref_question, created_at, read_at
       FROM (SELECT * FROM advisor_messages WHERE ma_sv = ? ORDER BY id DESC LIMIT 300) t
      ORDER BY id ASC`,
    [maSv],
  );
  const acad = (await loadAcademics(db, [maSv])).get(maSv);
  return {
    profile: {
      maSv: sv.ma_sv,
      hoTen: sv.ho_ten,
      email: sv.email,
      sdt: sv.sdt,
      trangThai: sv.trang_thai,
      namNhapHoc: sv.nam_nhap_hoc,
      maCtdt: sv.ma_ctdt,
      maLop: sv.ma_lop,
      tenLop: sv.ten_lop,
      ...acad,
    },
    messages: rows.map(mapMsg),
  };
}

async function advisorSend(db, advisor, maSv, text) {
  const body = String(text || '').trim();
  if (!body) throw httpError(400, 'Nội dung trống');
  await assertStudent(db, advisor, maSv);
  const [ins] = await db.query(
    `INSERT INTO advisor_messages (ma_sv, advisor_id, sender, kind, content)
     VALUES (?, ?, 'advisor', 'text', ?)`,
    [maSv, advisor.id, body],
  );
  return { id: String(ins.insertId) };
}

/** Trang "Sinh viên phụ trách" */
async function listStudents(db, advisor) {
  const sc = scopeSql(advisor);
  const [rows] = await db.query(
    `SELECT sv.ma_sv, sv.ho_ten, sv.email, sv.sdt, sv.trang_thai, sv.nam_nhap_hoc,
            sv.ma_ctdt, sv.ma_lop, l.ten_lop,
            (SELECT COUNT(*) FROM advisor_messages m
              WHERE m.ma_sv = sv.ma_sv AND m.sender = 'student' AND m.read_at IS NULL) AS unread
       FROM sinh_vien sv
       LEFT JOIN lop_sinh_hoat l ON l.ma_lop = sv.ma_lop
      WHERE ${sc.sql}
      ORDER BY sv.ma_lop, sv.ho_ten
      LIMIT 2000`,
    sc.params,
  );
  const acad = await loadAcademics(db, rows.map((r) => r.ma_sv));
  return rows.map((r) => ({
    maSv: r.ma_sv,
    hoTen: r.ho_ten,
    email: r.email,
    sdt: r.sdt,
    trangThai: r.trang_thai,
    namNhapHoc: r.nam_nhap_hoc,
    maCtdt: r.ma_ctdt,
    maLop: r.ma_lop,
    tenLop: r.ten_lop,
    unread: Number(r.unread) || 0,
    ...acad.get(r.ma_sv),
  }));
}

/** Trang "Báo cáo" */
async function report(db, advisor) {
  const students = await listStudents(db, advisor);
  const sc = scopeSql(advisor);

  const [chatRows] = await db.query(
    `SELECT COUNT(DISTINCT m.ma_sv) AS active,
            COALESCE(SUM(m.kind = 'forward'), 0) AS forwarded,
            COALESCE(SUM(m.created_at >= NOW() - INTERVAL 7 DAY), 0) AS week,
            COALESCE(SUM(m.sender = 'student' AND m.read_at IS NULL), 0) AS unread
       FROM advisor_messages m JOIN sinh_vien sv ON sv.ma_sv = m.ma_sv
      WHERE ${sc.sql}`,
    sc.params,
  );
  const [fbRows] = await db.query(
    `SELECT COALESCE(SUM(f.rating = 1), 0) AS up, COALESCE(SUM(f.rating = -1), 0) AS down
       FROM chat_feedbacks f
       JOIN chat_messages m ON m.message_id = f.message_id
       JOIN chat_conversations c ON c.conversation_id = m.conversation_id
       JOIN chat_users u ON u.user_id = c.user_id
       JOIN sinh_vien sv ON sv.ma_sv = u.ma_sv
      WHERE ${sc.sql}`,
    sc.params,
  );

  const withGpa = students.filter((s) => s.gpa != null);
  const bucket = (lo, hi) => withGpa.filter((s) => s.gpa >= lo && s.gpa < hi).length;
  const byClass = new Map();
  for (const s of students) {
    const k = s.maLop || 'Chưa xếp lớp';
    if (!byClass.has(k)) byClass.set(k, { lop: s.tenLop || k, students: 0, gpaSum: 0, gpaN: 0, warning: 0 });
    const c = byClass.get(k);
    c.students += 1;
    if (s.gpa != null) { c.gpaSum += s.gpa; c.gpaN += 1; }
    if (s.warning === 'Cảnh báo học vụ') c.warning += 1;
  }
  const c = chatRows[0] || {};

  return {
    totals: {
      students: students.length,
      avgGpa: withGpa.length ? Number((withGpa.reduce((a, s) => a + s.gpa, 0) / withGpa.length).toFixed(2)) : null,
      warning: students.filter((s) => s.warning === 'Cảnh báo học vụ').length,
      withDebts: students.filter((s) => s.debts > 0).length,
      unread: Number(c.unread) || 0,
    },
    chat: {
      activeStudents: Number(c.active) || 0,
      forwarded: Number(c.forwarded) || 0,
      week: Number(c.week) || 0,
      unread: Number(c.unread) || 0,
    },
    gpaBuckets: [
      { label: '< 2.0', value: bucket(0, 2.0) },
      { label: '2.0 - 2.49', value: bucket(2.0, 2.5) },
      { label: '2.5 - 3.19', value: bucket(2.5, 3.2) },
      { label: '3.2 - 3.59', value: bucket(3.2, 3.6) },
      { label: '≥ 3.6', value: bucket(3.6, 99) },
    ],
    byClass: [...byClass.values()].map((x) => ({
      lop: x.lop,
      students: x.students,
      avgGpa: x.gpaN ? Number((x.gpaSum / x.gpaN).toFixed(2)) : null,
      warning: x.warning,
    })),
    feedback: { up: Number(fbRows[0]?.up) || 0, down: Number(fbRows[0]?.down) || 0 },
    atRisk: withGpa
      .filter((s) => s.warning === 'Cảnh báo học vụ' || s.debts > 0)
      .sort((a, b) => a.gpa - b.gpa)
      .slice(0, 8)
      .map((s) => ({ maSv: s.maSv, hoTen: s.hoTen, maLop: s.maLop, gpa: s.gpa, debts: s.debts })),
  };
}

/* ======================================================================
 * Router
 * ====================================================================== */
function createAdvisorRouter({ db, requireAdmin }) {
  const router = express.Router();
  const wrap = (fn) => async (req, res) => {
    try {
      res.json({ success: true, data: await fn(req) });
    } catch (e) {
      console.error('[advisorService]', e);
      res.status(e.status || 500).json({ success: false, message: e.message || 'Lỗi máy chủ' });
    }
  };
  const advisorOf = (req) => ({ id: req.user.id, role: req.user.role });

  // --- Chat với bot: đánh giá + chuyển tiếp cho cố vấn
  router.post('/escalate', wrap((req) =>
    escalate(db, {
      userId: req.body.user_id,
      conversationId: req.body.conversation_id,
      messageId: req.body.message_id,
    })));
  router.post('/feedback', wrap((req) =>
    setFeedback(db, {
      userId: req.body.user_id,
      conversationId: req.body.conversation_id,
      messageId: req.body.message_id,
      value: req.body.value,
    })));
  router.get('/message-meta/:id', wrap((req) => listMessageMeta(db, req.params.id)));

  // --- Sinh viên <-> cố vấn (trang "Nhắn cố vấn")
  router.get('/student-advisor/:maSv', wrap((req) => studentThread(db, req.params.maSv)));
  router.get('/student-advisor/:maSv/unread', wrap((req) => studentUnread(db, req.params.maSv)));
  router.post('/student-advisor/:maSv/send', wrap((req) => studentSend(db, req.params.maSv, req.body.text)));

  // --- Cố vấn
  router.get('/advisor/contacts', requireAdmin, wrap((req) => listContacts(db, advisorOf(req))));
  router.get('/advisor/chat/:maSv', requireAdmin, wrap((req) => chatDetail(db, advisorOf(req), req.params.maSv)));
  router.post('/advisor/chat/:maSv/send', requireAdmin, wrap((req) => advisorSend(db, advisorOf(req), req.params.maSv, req.body.text)));
  router.get('/advisor/students', requireAdmin, wrap((req) => listStudents(db, advisorOf(req))));
  router.get('/advisor/reports', requireAdmin, wrap((req) => report(db, advisorOf(req))));

  return router;
}

module.exports = {
  createAdvisorRouter,
  escalate,
  setFeedback,
  listMessageMeta,
  studentThread,
  studentSend,
  listContacts,
  chatDetail,
  advisorSend,
  listStudents,
  report,
};