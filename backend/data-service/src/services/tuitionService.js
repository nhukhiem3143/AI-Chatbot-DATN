const { getPool } = require('../config/database');

class TuitionService {
    async getTuitionByStudent(maSV) {
        const pool = await getPool();
        const [rows] = await pool.execute(`
            SELECT * FROM view_hoc_phi_sinh_vien 
            WHERE ma_sv = ? 
            ORDER BY nam_hoc DESC, hoc_ky DESC
        `, [maSV]);
        return rows;
    }
}
module.exports = new TuitionService();