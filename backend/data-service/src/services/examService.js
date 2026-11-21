const { getPool } = require('../config/database');

class ExamService {
    async getUpcomingExams(maSV) {
        const pool = await getPool();
        // Query trực tiếp, GROUP BY theo mã môn để tránh nhân bản
        const [rows] = await pool.execute(`
            SELECT 
                mh.ma_mon, 
                mh.ten_mon, 
                MIN(lt.ngay_thi) AS ngay_thi, 
                MIN(lt.gio_bat_dau) AS gio_bat_dau, 
                MIN(lt.phong_thi) AS phong_thi, 
                MIN(lt.hinh_thuc_thi) AS hinh_thuc_thi
            FROM dang_ky_lop_hp dk
            JOIN lop_hoc_phan lhp ON dk.ma_lop_hp = lhp.ma_lop_hp
            JOIN mon_hoc mh ON lhp.ma_mon = mh.ma_mon
            JOIN lich_thi lt ON lhp.ma_lop_hp = lt.ma_lop_hp
            WHERE dk.ma_sv = ? 
              AND dk.trang_thai = 'Đã duyệt' 
              AND lt.ngay_thi >= CURDATE()
            GROUP BY mh.ma_mon, mh.ten_mon
            ORDER BY ngay_thi ASC, gio_bat_dau ASC
        `, [maSV]);
        return rows;
    }
}
module.exports = new ExamService();