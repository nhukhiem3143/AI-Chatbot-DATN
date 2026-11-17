const { getPool } = require('../config/database');

class AcademicService {
    async checkStudentExists(maSV) {
        const pool = await getPool();
        const [rows] = await pool.execute(`SELECT COUNT(*) AS cnt FROM sinh_vien WHERE ma_sv = ?`, [maSV]);
        return rows[0].cnt > 0;
    }
    async getStudentOverview(maSV) {
        const pool = await getPool();
        const [result] = await pool.execute('CALL sp_lay_thong_tin_sinh_vien(?)', [maSV]);
        return result[0][0] || null;
    }
    async getStudentDetails(maSV) {
        const pool = await getPool();
        const [rows] = await pool.execute(`
            SELECT sv.*, ctdt.tong_tin_chi, ctdt.tong_hoc_ky, ng.ten_nganh, he.ten_he, cn.ten_chuyen_nganh
            FROM sinh_vien sv
            JOIN chuong_trinh_dao_tao ctdt ON sv.ma_ctdt = ctdt.ma_ctdt
            JOIN nganh ng ON ctdt.ma_nganh = ng.ma_nganh
            JOIN he_dao_tao he ON ctdt.ma_he = he.ma_he
            LEFT JOIN chuyen_nganh cn ON ctdt.ma_chuyen_nganh = cn.ma_chuyen_nganh
            WHERE sv.ma_sv = ?`, [maSV]);
        return rows[0] || null;
    }
    async getGPAInfo(maSV) {
        const pool = await getPool();
        const [rows] = await pool.execute(`SELECT * FROM view_gpa_sinh_vien WHERE ma_sv = ? ORDER BY nam_hoc DESC, hoc_ky DESC`, [maSV]);
        // Tách thông tin không đổi theo học kỳ (student) khỏi thông tin theo từng học kỳ (semesters)
        // Dòng đầu tiên = học kỳ mới nhất (ORDER BY ... DESC) nên dùng làm nguồn cho student
        if (!rows.length) return { student: null, semesters: [] };
        const r = rows[0];
        return {
            student: {
                ma_sv: r.ma_sv,
                ho_ten: r.ho_ten,
                ma_ctdt: r.ma_ctdt,
                tin_chi_yeu_cau_tot_nghiep: r.tin_chi_yeu_cau_tot_nghiep,
                dieu_kien_tot_nghiep_gpa: r.dieu_kien_tot_nghiep_gpa,
                tong_tin_chi_dat: r.tong_tin_chi_dat,
                phan_tram_hoan_thanh: r.phan_tram_hoan_thanh,
                xep_loai_hoc_luc: r.xep_loai_hoc_luc,
                trang_thai_tot_nghiep: r.trang_thai_tot_nghiep,
                gpa_tich_luy: r.gpa_tich_luy, // <-- THÊM DÒNG NÀY
                gpa_hoc_ky_gan_nhat: r.gpa_hoc_ky // <-- (Tùy chọn) Thêm luôn GPA học kỳ gần nhất
            },
            semesters: rows.map(x => ({
                nam_hoc: x.nam_hoc,
                hoc_ky: x.hoc_ky,
                gpa_hoc_ky: x.gpa_hoc_ky,
                gpa_tich_luy: x.gpa_tich_luy,
                tong_tin_chi_dang_ky: x.tong_tin_chi_dang_ky
            }))
        };
    }
    async getGradeHistory(maSV, hocKy = null) {
        const pool = await getPool();
        const [result] = await pool.execute('CALL sp_lay_lich_su_hoc_tap(?, ?)', [maSV, hocKy]);
        return result[0];
    }
    async getLatestResults(maSV) {
        const pool = await getPool();
        const [rows] = await pool.execute(`SELECT kq.*, mh.ten_mon, mh.so_tin_chi FROM view_ket_qua_cuoi kq JOIN mon_hoc mh ON kq.ma_mon = mh.ma_mon WHERE kq.ma_sv = ? ORDER BY kq.hoc_ky`, [maSV]);
        return rows;
    }
    async getStudyProgress(maSV) {
        const pool = await getPool();
        const [result] = await pool.execute('CALL sp_lay_tien_do_hoc_tap(?)', [maSV]);
        return result[0];
    }
    async getStudyStatistics(maSV) {
        const pool = await getPool();
        const [rows] = await pool.execute(`
            SELECT ? AS ma_sv,
                COUNT(CASE WHEN trang_thai_hoc != 'Chưa học' THEN 1 END) AS tong_mon_da_hoc,
                COUNT(CASE WHEN trang_thai_hoc = 'Đã đạt' THEN 1 END) AS so_mon_dat,
                COUNT(CASE WHEN trang_thai_hoc IN ('Đã học nhưng trượt', 'Trượt nhiều lần - cần tư vấn') THEN 1 END) AS so_mon_truot,
                COUNT(CASE WHEN trang_thai_hoc IN ('Đang học', 'Đang học (chưa thi)') THEN 1 END) AS so_mon_dang_hoc,
                IFNULL(SUM(CASE WHEN trang_thai_hoc = 'Đã đạt' THEN so_tin_chi ELSE 0 END), 0) AS tong_tin_chi_dat,
                AVG(CASE WHEN trang_thai_hoc = 'Đã đạt' AND diem_so IS NOT NULL THEN diem_so END) AS diem_so_trung_binh,
                MAX(hoc_ky_thuc_hien) AS hoc_ky_gan_nhat, MAX(nam_hoc_thuc_hien) AS nam_hoc_gan_nhat
            FROM view_tien_do_sinh_vien WHERE ma_sv = ?
        `, [maSV, maSV]);
        return rows[0] || null;
    }
    async getDebtCourses(maSV) {
        const pool = await getPool();
        const [result] = await pool.execute('CALL sp_lay_danh_sach_mon_no(?)', [maSV]);
        return result[0];
    }
    async getAvailableCourses(maSV, hocKyThucTe = null) {
        const pool = await getPool();
        const [result] = await pool.execute('CALL sp_lay_mon_co_the_dang_ky(?, ?)', [maSV, hocKyThucTe]);
        return result[0];
    }
    async getStandardCurriculum(maSV) {
        const pool = await getPool();
        const [rows] = await pool.execute(`SELECT ttc.*, mh.ten_mon, mh.so_tin_chi FROM sinh_vien sv JOIN tien_trinh_chuan ttc ON sv.ma_ctdt = ttc.ma_ctdt JOIN mon_hoc mh ON ttc.ma_mon = mh.ma_mon WHERE sv.ma_sv = ? ORDER BY ttc.hoc_ky_chuan`, [maSV]);
        return rows;
    }
    async getRegistrationHistory(maSV) {
        const pool = await getPool();
        const [rows] = await pool.execute(`SELECT dk.*, lhp.ten_lop_hp, lhp.giang_vien, mh.ten_mon, mh.so_tin_chi FROM dang_ky_lop_hp dk JOIN lop_hoc_phan lhp ON dk.ma_lop_hp = lhp.ma_lop_hp JOIN mon_hoc mh ON lhp.ma_mon = mh.ma_mon WHERE dk.ma_sv = ? ORDER BY dk.nam_hoc DESC, dk.hoc_ky DESC`, [maSV]);
        return rows;
    }
    async getAcademicWarning(maSV) {
        const pool = await getPool();
        const [rows] = await pool.execute(`SELECT * FROM view_canh_bao_hoc_vu WHERE ma_sv = ?`, [maSV]);
        return rows[0] || null;
    }
    async getWeakCourses(maSV) {
        const pool = await getPool();
        const [rows] = await pool.execute(`SELECT * FROM view_phan_tich_diem_yeu WHERE ma_sv = ? ORDER BY so_lan_truot DESC`, [maSV]);
        return rows;
    }
    async getGraduationPrediction(maSV) {
        const pool = await getPool();
        const [rows] = await pool.execute(`SELECT * FROM view_du_doan_tot_nghiep WHERE ma_sv = ?`, [maSV]);
        return rows[0] || null;
    }
    async analyzeAcademicPerformance(maSV) {
        const pool = await getPool();
        const [resultsets] = await pool.execute('CALL sp_phan_tich_hoc_luc(?)', [maSV]);
        return { warning: resultsets[0]?.[0] || null, weakCourses: resultsets[1] || [], graduation: resultsets[2]?.[0] || null };
    }
    async suggestNextSemesterCourses(maSV, soTinChi = null, uuTienMonNo = true) {
        const pool = await getPool();
        const [result] = await pool.execute('CALL sp_goi_y_mon_hoc_ky_tiep(?, ?, ?)', [maSV, uuTienMonNo ? 1 : 0, soTinChi]);
        return { courses: result[0], totalCredits: result[0].reduce((sum, c) => sum + (c.so_tin_chi || 0), 0) };
    }
    async recalculateGPA(maSV = null) {
        const pool = await getPool();
        await pool.execute('CALL sp_tinh_lai_gpa(?)', [maSV]);
        return { success: true };
    }
    async getFullStudentInfo(maSV) {
        const [details, overview, statistics, gpa, progress, debt, grades, reg, curr, warn, weak, grad, avail] = await Promise.all([
            this.getStudentDetails(maSV), this.getStudentOverview(maSV), this.getStudyStatistics(maSV),
            this.getGPAInfo(maSV), this.getStudyProgress(maSV), this.getDebtCourses(maSV),
            this.getGradeHistory(maSV), this.getRegistrationHistory(maSV), this.getStandardCurriculum(maSV),
            this.getAcademicWarning(maSV), this.getWeakCourses(maSV), this.getGraduationPrediction(maSV),
            this.getAvailableCourses(maSV)
        ]);
        return { details, overview, statistics, gpa, progress, debt, grades, reg, curr, warn, weak, grad, avail };
    }
}
module.exports = new AcademicService();