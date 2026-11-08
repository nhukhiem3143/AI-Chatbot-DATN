const { getPool } = require('../config/database');

class ExamService {
    async getUpcomingExams(maSV) {
        const pool = await getPool();
        const [rows] = await pool.execute(`
            SELECT * FROM view_lich_thi_sinh_vien 
            WHERE ma_sv = ? 
            ORDER BY ngay_thi ASC, gio_bat_dau ASC
        `, [maSV]);
        return rows;
    }
}
module.exports = new ExamService();