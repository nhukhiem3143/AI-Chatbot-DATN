// src/routes/advisorChat.js
// Gắn advisorService vào Express: /api/chatbot/feedback, /escalate, /advisor/tickets...
//
// File này tự thích ứng với cách src/config/database.js export pool và cách
// authMiddleware gắn thông tin user. Nếu tên khác, chỉ cần sửa 2 hàm
// getPool() và getAuthUser() bên dưới.

const database = require('../config/database');
const { requireAuth } = require('../middleware/authMiddleware');
const { createAdvisorRouter } = require('../services/advisorService');

/* ---------- Adapter DB: luôn trả về dạng mysql2 [rows|result, fields] ---------- */
async function getPool() {
  // pool có thể là object, Promise, hoặc hàm getPool()/getPool() async
  const candidates = [
    database.pool,
    typeof database.getPool === 'function' ? database.getPool() : null,
    typeof database.default === 'object' ? database.default : null,
    database,
  ];
  for (const c of candidates) {
    let p = await c;
    if (p && typeof p.promise === 'function') p = p.promise(); // mysql2 callback pool -> promise pool
    if (p && typeof p.query === 'function') return p;
  }
  // helper dạng database.query(sql, params) trả thẳng rows/result
  if (typeof database.query === 'function') return { query: database.query.bind(database), raw: true };
  if (typeof database.execute === 'function') return { query: database.execute.bind(database), raw: true };
  throw new Error(
    'advisorChat: không dùng được src/config/database.js. Các export hiện có: ' +
      Object.keys(database).join(', '),
  );
}

const db = {
  async query(sql, params) {
    const pool = await getPool();
    const res = await pool.query(sql, params);
    // helper kiểu query() trả thẳng rows/result -> bọc lại thành [result]
    return pool.raw && !(Array.isArray(res) && res.length === 2 && Array.isArray(res[1])) ? [res] : res;
  },
};

/* ---------- Auth: cố vấn / admin ---------- */
function getAuthUser(req) {
  const u = req.user || req.admin || req.auth || {};
  return {
    id: u.id ?? u.userId ?? u.admin_id ?? u.sub,
    role: String(u.role || '').toUpperCase(),
  };
}

function requireAdvisor(req, res, next) {
  requireAuth(req, res, (err) => {
    if (err) return next(err);
    const u = getAuthUser(req);
    if (!u.id || !['ADVISOR', 'ADMIN'].includes(u.role)) {
      return res.status(403).json({ success: false, message: 'Không có quyền cố vấn' });
    }
    req.user = u; // advisorService dùng req.user.id / req.user.role
    next();
  });
}

module.exports = createAdvisorRouter({ db, requireAdmin: requireAdvisor });