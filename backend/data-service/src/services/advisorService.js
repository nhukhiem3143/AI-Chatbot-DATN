/**
 * advisorService.js  (BACKEND - Node/Express, CommonJS, mysql2/promise)
 *
 * Dùng dữ liệu thật từ: chat_conversations, chat_users, chat_messages,
 * chat_feedbacks, sinh_vien, admin_users (+ bảng mới advisor_notes).
 *
 * Cách gắn vào server (ví dụ):
 *   const { createAdvisorRouter } = require('./services/advisorService');
 *   app.use('/chatbot', createAdvisorRouter({ db: pool, requireAdmin: authAdminMiddleware }));
 *
 * - `db`          : mysql2/promise pool (có .query)
 * - `requireAdmin`: middleware xác thực JWT admin, gán req.user = { id, role }
 *                   (role: 'ADMIN' | 'ADVISOR'). Id = admin_users.id.
 */
const express = require('express');

const httpError = (status, message) => Object.assign(new Error(message), { status });

const STATUS_TO_TAB = { WAITING_ADVISOR: 'new', ADVISOR_ACTIVE: 'doing' };
const tabOf = (status) => STATUS_TO_TAB[status] || 'done';

/* ---------------- Phía sinh viên ---------------- */

/** Sinh viên bấm "Chuyển cho cố vấn" */
async function escalate(db, { userId, conversationId }) {
  const [rows] = await db.query(
    `SELECT c.conversation_id, c.user_id, c.status, u.ma_sv, sv.advisor_id
       FROM chat_conversations c
       JOIN chat_users u ON u.user_id = c.user_id
       LEFT JOIN sinh_vien sv ON sv.ma_sv = u.ma_sv
      WHERE c.conversation_id = ?`,
    [conversationId],
  );
  const conv = rows[0];
  if (!conv) throw httpError(404, 'Không tìm thấy hội thoại');
  if (userId && conv.user_id !== userId) throw httpError(403, 'Không có quyền');
  if (!conv.ma_sv) throw httpError(400, 'Cần đăng nhập tài khoản sinh viên');

  // Chỉ bỏ qua nếu đã đang chờ / đang được cố vấn xử lý (status NULL hoặc giá trị lạ vẫn chuyển)
  if (conv.status !== 'WAITING_ADVISOR' && conv.status !== 'ADVISOR_ACTIVE') {
    await db.query(
      `UPDATE chat_conversations
          SET status = 'WAITING_ADVISOR',
              advisor_id = COALESCE(?, advisor_id),
              last_activity = NOW()
        WHERE conversation_id = ?`,
      [conv.advisor_id, conversationId],
    );
  }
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

/* ---------------- Phía cố vấn ---------------- */

function visibilityClause(advisor) {
  // ADMIN thấy tất cả; ADVISOR thấy ticket của mình + ticket chưa ai nhận
  // + sinh viên thuộc lớp do cố vấn này phụ trách (sinh_vien.advisor_id)
  if (advisor.role === 'ADMIN') return { sql: '1=1', params: [] };
  return {
    sql: `(c.advisor_id = ?
           OR c.user_id IN (SELECT u2.user_id FROM chat_users u2
                              JOIN sinh_vien s2 ON s2.ma_sv = u2.ma_sv
                             WHERE s2.advisor_id = ?)
           OR (c.advisor_id IS NULL AND c.status = 'WAITING_ADVISOR'))`,
    params: [advisor.id, advisor.id],
  };
}

// Ngưỡng cảnh báo học vụ theo GPA tích lũy (chỉnh theo quy chế trường)
const GPA_WARNING = 2.0;

/** GPA, tín chỉ, môn nợ, lịch sử GPA theo từng sinh viên (dữ liệu thật) */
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
    // dòng cuối cùng (kỳ mới nhất) quyết định GPA / tín chỉ hiện tại
    a.gpa = r.gpa_tich_luy != null ? Number(r.gpa_tich_luy) : a.gpa;
    a.credits = r.tong_tin_chi_dat != null ? Number(r.tong_tin_chi_dat) : a.credits;
  }
  for (const r of debtRows) out.get(r.ma_sv).debts = Number(r.debts);
  for (const a of out.values()) {
    a.warning = a.gpa == null ? null : a.gpa < GPA_WARNING ? 'Cảnh báo học vụ' : 'Không';
  }
  return out;
}

async function listTickets(db, advisor) {
  const vis = visibilityClause(advisor);
  const [rows] = await db.query(
    `SELECT c.conversation_id, c.title, c.status, c.last_activity, c.advisor_id,
            u.user_id, u.ma_sv,
            COALESCE(sv.ho_ten, u.ho_ten, 'Khách') AS ho_ten,
            sv.email, sv.sdt, sv.ma_ctdt, sv.nam_nhap_hoc, sv.trang_thai,
            sv.ma_lop, l.ten_lop,
            (SELECT COUNT(*) FROM chat_feedbacks f
               JOIN chat_messages m ON m.message_id = f.message_id
              WHERE m.conversation_id = c.conversation_id AND f.rating = -1) AS dislikes
       FROM chat_conversations c
       JOIN chat_users u ON u.user_id = c.user_id
       LEFT JOIN sinh_vien sv ON sv.ma_sv = u.ma_sv
       LEFT JOIN lop_sinh_hoat l ON l.ma_lop = sv.ma_lop
      WHERE (c.status IN ('WAITING_ADVISOR', 'ADVISOR_ACTIVE')
             OR (c.advisor_id IS NOT NULL AND c.status IN ('BOT', 'CLOSED')))
        AND ${vis.sql}
      ORDER BY c.last_activity DESC
      LIMIT 200`,
    vis.params,
  );

  const academics = await loadAcademics(db, [...new Set(rows.map((r) => r.ma_sv).filter(Boolean))]);

  return rows.map((r) => ({
    id: r.conversation_id,
    title: r.title,
    status: tabOf(r.status),
    lastActivity: r.last_activity,
    student: r.ho_ten,
    maSv: r.ma_sv,
    reason:
      academics.get(r.ma_sv)?.warning === 'Cảnh báo học vụ'
        ? 'Cảnh báo học vụ'
        : r.dislikes > 0
          ? 'Bot chưa giải đáp được'
          : 'Sinh viên yêu cầu gặp cố vấn',
    profile: {
      maSv: r.ma_sv,
      email: r.email,
      sdt: r.sdt,
      maCtdt: r.ma_ctdt,
      namNhapHoc: r.nam_nhap_hoc,
      trangThai: r.trang_thai,
      maLop: r.ma_lop,
      tenLop: r.ten_lop,
      ...(academics.get(r.ma_sv) || { gpa: null, credits: null, debts: null, warning: null, gpaHistory: [] }),
    },
  }));
}

/** Sinh viên do cố vấn phụ trách (theo sinh_vien.advisor_id = lớp); ADMIN thấy tất cả */
async function listStudents(db, advisor) {
  const isAdmin = advisor.role === 'ADMIN';
  const [rows] = await db.query(
    `SELECT sv.ma_sv, sv.ho_ten, sv.email, sv.sdt, sv.trang_thai, sv.nam_nhap_hoc,
            sv.ma_ctdt, sv.ma_lop, l.ten_lop,
            (SELECT COUNT(*) FROM chat_conversations c
               JOIN chat_users u ON u.user_id = c.user_id
              WHERE u.ma_sv = sv.ma_sv
                AND c.status IN ('WAITING_ADVISOR', 'ADVISOR_ACTIVE')) AS open_tickets
       FROM sinh_vien sv
       LEFT JOIN lop_sinh_hoat l ON l.ma_lop = sv.ma_lop
      WHERE ${isAdmin ? '1=1' : 'sv.advisor_id = ?'}
      ORDER BY sv.ma_lop, sv.ho_ten
      LIMIT 2000`,
    isAdmin ? [] : [advisor.id],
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
    openTickets: Number(r.open_tickets) || 0,
    ...acad.get(r.ma_sv),
  }));
}

/** Số liệu báo cáo cho cố vấn */
async function report(db, advisor) {
  const students = await listStudents(db, advisor);
  const tickets = await listTickets(db, advisor);
  const isAdmin = advisor.role === 'ADMIN';

  const [fbRows] = await db.query(
    `SELECT COALESCE(SUM(f.rating = 1), 0) AS up, COALESCE(SUM(f.rating = -1), 0) AS down
       FROM chat_feedbacks f
       JOIN chat_messages m ON m.message_id = f.message_id
       JOIN chat_conversations c ON c.conversation_id = m.conversation_id
       JOIN chat_users u ON u.user_id = c.user_id
       JOIN sinh_vien s ON s.ma_sv = u.ma_sv
      WHERE ${isAdmin ? '1=1' : 's.advisor_id = ?'}`,
    isAdmin ? [] : [advisor.id],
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

  return {
    totals: {
      students: students.length,
      avgGpa: withGpa.length ? Number((withGpa.reduce((a, s) => a + s.gpa, 0) / withGpa.length).toFixed(2)) : null,
      warning: students.filter((s) => s.warning === 'Cảnh báo học vụ').length,
      withDebts: students.filter((s) => s.debts > 0).length,
      openTickets: tickets.filter((t) => t.status !== 'done').length,
    },
    tickets: {
      new: tickets.filter((t) => t.status === 'new').length,
      doing: tickets.filter((t) => t.status === 'doing').length,
      done: tickets.filter((t) => t.status === 'done').length,
    },
    gpaBuckets: [
      { label: '< 2.0', value: bucket(0, 2.0) },
      { label: '2.0 - 2.49', value: bucket(2.0, 2.5) },
      { label: '2.5 - 3.19', value: bucket(2.5, 3.2) },
      { label: '3.2 - 3.59', value: bucket(3.2, 3.6) },
      { label: '≥ 3.6', value: bucket(3.6, 99) },
    ],
    byClass: [...byClass.values()].map((c) => ({
      lop: c.lop,
      students: c.students,
      avgGpa: c.gpaN ? Number((c.gpaSum / c.gpaN).toFixed(2)) : null,
      warning: c.warning,
    })),
    feedback: { up: Number(fbRows[0]?.up) || 0, down: Number(fbRows[0]?.down) || 0 },
    atRisk: withGpa
      .filter((s) => s.warning === 'Cảnh báo học vụ' || s.debts > 0)
      .sort((a, b) => a.gpa - b.gpa)
      .slice(0, 8)
      .map((s) => ({ maSv: s.maSv, hoTen: s.hoTen, maLop: s.maLop, gpa: s.gpa, debts: s.debts })),
  };
}

async function getTicket(db, advisor, conversationId) {
  const vis = visibilityClause(advisor);
  const [convRows] = await db.query(
    `SELECT c.conversation_id FROM chat_conversations c
      WHERE c.conversation_id = ? AND ${vis.sql}`,
    [conversationId, ...vis.params],
  );
  if (!convRows[0]) throw httpError(404, 'Không tìm thấy yêu cầu');

  const [msgs] = await db.query(
    `SELECT message_id, role, message, created_at
       FROM chat_messages
      WHERE conversation_id = ?
      ORDER BY created_at ASC, message_id ASC`,
    [conversationId],
  );
  const [notes] = await db.query(
    'SELECT note FROM advisor_notes WHERE conversation_id = ?',
    [conversationId],
  );
  return {
    messages: msgs.map((m) => ({
      id: String(m.message_id),
      from: m.role === 'user' ? 'student' : m.role === 'advisor' ? 'advisor' : 'bot',
      text: m.message,
      at: m.created_at,
    })),
    note: notes[0]?.note || '',
  };
}

/** Tiếp quản: WAITING_ADVISOR -> ADVISOR_ACTIVE */
async function takeOver(db, advisor, conversationId) {
  const [res] = await db.query(
    `UPDATE chat_conversations
        SET status = 'ADVISOR_ACTIVE', advisor_id = ?, last_activity = NOW()
      WHERE conversation_id = ? AND status IN ('WAITING_ADVISOR', 'ADVISOR_ACTIVE')
        AND (advisor_id IS NULL OR advisor_id = ? OR ? = 'ADMIN')`,
    [advisor.id, conversationId, advisor.id, advisor.role],
  );
  if (!res.affectedRows) throw httpError(409, 'Yêu cầu đã được người khác tiếp quản');
  return { ok: true };
}

/** Cố vấn gửi tin: lưu role='advisor' để sinh viên thấy khi tải/poll lịch sử */
async function reply(db, advisor, conversationId, text) {
  const body = String(text || '').trim();
  if (!body) throw httpError(400, 'Nội dung trống');

  const [rows] = await db.query(
    'SELECT status, advisor_id FROM chat_conversations WHERE conversation_id = ?',
    [conversationId],
  );
  const conv = rows[0];
  if (!conv) throw httpError(404, 'Không tìm thấy hội thoại');
  if (conv.advisor_id && conv.advisor_id !== advisor.id && advisor.role !== 'ADMIN') {
    throw httpError(403, 'Yêu cầu thuộc cố vấn khác');
  }

  const [ins] = await db.query(
    `INSERT INTO chat_messages (conversation_id, role, message, created_at)
     VALUES (?, 'advisor', ?, NOW())`,
    [conversationId, body],
  );
  await db.query(
    `UPDATE chat_conversations
        SET status = 'ADVISOR_ACTIVE', advisor_id = ?, last_activity = NOW()
      WHERE conversation_id = ?`,
    [advisor.id, conversationId],
  );
  return { ok: true, id: String(ins.insertId) };
}

/** Trả lại cho bot -> status = BOT (vẫn nằm ở tab "Đã xong" vì advisor_id còn giữ) */
async function giveBack(db, advisor, conversationId) {
  const [res] = await db.query(
    `UPDATE chat_conversations
        SET status = 'BOT', advisor_id = COALESCE(advisor_id, ?), last_activity = NOW()
      WHERE conversation_id = ?`,
    [advisor.id, conversationId],
  );
  if (!res.affectedRows) throw httpError(404, 'Không tìm thấy hội thoại');
  return { ok: true };
}

async function saveNote(db, conversationId, note) {
  await db.query(
    `INSERT INTO advisor_notes (conversation_id, note) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE note = VALUES(note)`,
    [conversationId, String(note ?? '')],
  );
  return { ok: true };
}

/* ---------------- Router ---------------- */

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

  // Sinh viên
  router.post('/escalate', wrap((req) =>
    escalate(db, { userId: req.body.user_id, conversationId: req.body.conversation_id })));
  router.post('/feedback', wrap((req) =>
    setFeedback(db, {
      userId: req.body.user_id,
      conversationId: req.body.conversation_id,
      messageId: req.body.message_id,
      value: req.body.value,
    })));

  router.get('/message-meta/:id', wrap((req) => listMessageMeta(db, req.params.id)));

  // Cố vấn
  router.get('/advisor/students', requireAdmin, wrap((req) => listStudents(db, advisorOf(req))));
  router.get('/advisor/reports', requireAdmin, wrap((req) => report(db, advisorOf(req))));
  router.get('/advisor/tickets', requireAdmin, wrap((req) => listTickets(db, advisorOf(req))));
  router.get('/advisor/tickets/:id', requireAdmin, wrap((req) => getTicket(db, advisorOf(req), req.params.id)));
  router.post('/advisor/tickets/:id/take', requireAdmin, wrap((req) => takeOver(db, advisorOf(req), req.params.id)));
  router.post('/advisor/tickets/:id/reply', requireAdmin, wrap((req) => reply(db, advisorOf(req), req.params.id, req.body.text)));
  router.post('/advisor/tickets/:id/give-back', requireAdmin, wrap((req) => giveBack(db, advisorOf(req), req.params.id)));
  router.post('/advisor/tickets/:id/note', requireAdmin, wrap((req) => saveNote(db, req.params.id, req.body.note)));

  return router;
}

module.exports = {
  createAdvisorRouter,
  escalate,
  setFeedback,
  listMessageMeta,
  listTickets,
  listStudents,
  report,
  getTicket,
  takeOver,
  reply,
  giveBack,
  saveNote,
};