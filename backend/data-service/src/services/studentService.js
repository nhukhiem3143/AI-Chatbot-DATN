// =====================================================
// services/studentService.js
// Service xử lý các truy vấn liên quan đến sinh viên (MySQL)
// =====================================================

const { getPool } = require('../config/database');

class StudentService {

    // ─────────────────────────────────────────────────
    // 1. Kiểm tra sinh viên tồn tại
    // ─────────────────────────────────────────────────
    async checkStudentExists(maSV) {
        try {
            const pool = await getPool();
            const [rows] = await pool.execute(`
                SELECT COUNT(*) AS cnt FROM sinh_vien WHERE ma_sv = ?
            `, [maSV]);
            return rows[0].cnt > 0;
        } catch (error) {
            console.error('Error in checkStudentExists:', error);
            throw error;
        }
    }

    // ─────────────────────────────────────────────────
    // 2. Thông tin tổng quan (view_bao_cao_tong_hop)
    // ─────────────────────────────────────────────────
    async getStudentOverview(maSV) {
        try {
            const pool = await getPool();
            const [result] = await pool.execute('CALL sp_lay_thong_tin_sinh_vien(?)', [maSV]);
            return result[0][0] || null;
        } catch (error) {
            console.error('Error in getStudentOverview:', error);
            throw error;
        }
    }

    // ─────────────────────────────────────────────────
    // 3. Thông tin chi tiết sinh viên + CTĐT + ngành + hệ
    // ─────────────────────────────────────────────────
    async getStudentDetails(maSV) {
        try {
            const pool = await getPool();
            const [rows] = await pool.execute(`
                SELECT
                    sv.ma_sv,
                    sv.ho_ten,
                    sv.ngay_sinh,
                    sv.gioi_tinh,
                    sv.email,
                    sv.sdt,
                    sv.nam_nhap_hoc,
                    sv.trang_thai,

                    sv.ma_ctdt,
                    ctdt.tong_tin_chi,
                    ctdt.tong_hoc_ky,
                    ctdt.tin_chi_toi_thieu_moi_ky,
                    ctdt.tin_chi_toi_da_moi_ky,
                    ctdt.dieu_kien_tot_nghiep_gpa,
                    ctdt.loai_lien_thong,
                    ctdt.hinh_thuc_dao_tao,

                    ng.ma_nganh,
                    ng.ten_nganh,
                    ng.mo_ta AS mo_ta_nganh,

                    he.ma_he,
                    he.ten_he,
                    he.mo_ta AS mo_ta_he,

                    cn.ma_chuyen_nganh,
                    cn.ten_chuyen_nganh,
                    cn.mo_ta AS mo_ta_chuyen_nganh

                FROM sinh_vien sv
                JOIN chuong_trinh_dao_tao ctdt ON sv.ma_ctdt = ctdt.ma_ctdt
                JOIN nganh ng ON ctdt.ma_nganh = ng.ma_nganh
                JOIN he_dao_tao he ON ctdt.ma_he = he.ma_he
                LEFT JOIN chuyen_nganh cn ON ctdt.ma_chuyen_nganh = cn.ma_chuyen_nganh
                WHERE sv.ma_sv = ?
            `, [maSV]);
            return rows[0] || null;
        } catch (error) {
            console.error('Error in getStudentDetails:', error);
            throw error;
        }
    }

    // ─────────────────────────────────────────────────
    // 4. Danh sách môn nợ
    // ─────────────────────────────────────────────────
    async getDebtCourses(maSV) {
        try {
            const pool = await getPool();
            const [result] = await pool.execute('CALL sp_lay_danh_sach_mon_no(?)', [maSV]);
            return result[0];
        } catch (error) {
            console.error('Error in getDebtCourses:', error);
            throw error;
        }
    }

    // ─────────────────────────────────────────────────
    // 5. Tiến độ học tập
    // ─────────────────────────────────────────────────
    async getStudyProgress(maSV) {
        try {
            const pool = await getPool();
            const [result] = await pool.execute('CALL sp_lay_tien_do_hoc_tap(?)', [maSV]);
            return result[0];
        } catch (error) {
            console.error('Error in getStudyProgress:', error);
            throw error;
        }
    }

    // ─────────────────────────────────────────────────
    // 6. GPA theo từng học kỳ (view_gpa_sinh_vien)
    // ─────────────────────────────────────────────────
    async getGPAInfo(maSV) {
        try {
            const pool = await getPool();
            const [rows] = await pool.execute(`
                SELECT *
                FROM view_gpa_sinh_vien
                WHERE ma_sv = ?
                ORDER BY nam_hoc DESC, hoc_ky DESC
            `, [maSV]);
            return rows;
        } catch (error) {
            console.error('Error in getGPAInfo:', error);
            throw error;
        }
    }

    // ─────────────────────────────────────────────────
    // 7. GPA từng học kỳ (bảng gpa_sinh_vien)
    // ─────────────────────────────────────────────────
    async getGPABySemester(maSV) {
        try {
            const pool = await getPool();
            const [rows] = await pool.execute(`
                SELECT
                    nam_hoc,
                    hoc_ky,
                    gpa_hoc_ky,
                    gpa_tich_luy,
                    tong_tin_chi_dat,
                    tong_tin_chi_dang_ky,
                    ngay_cap_nhat
                FROM gpa_sinh_vien
                WHERE ma_sv = ?
                ORDER BY nam_hoc DESC, hoc_ky DESC
            `, [maSV]);
            return rows;
        } catch (error) {
            console.error('Error in getGPABySemester:', error);
            throw error;
        }
    }

    // ─────────────────────────────────────────────────
    // 8. Gợi ý môn học kỳ tiếp
    // ─────────────────────────────────────────────────
    async suggestNextSemesterCourses(maSV, soTinChi = null, uuTienMonNo = true) {
        try {
            const pool = await getPool();
            const uuTien = uuTienMonNo ? 1 : 0;
            const tinChiParam = (soTinChi !== null && soTinChi !== undefined) ? soTinChi : null;

            const [result] = await pool.execute(
                'CALL sp_goi_y_mon_hoc_ky_tiep(?, ?, ?)',
                [maSV, uuTien, tinChiParam]
            );

            const courses = result[0];
            const totalCredits = courses.reduce((sum, c) => sum + (c.so_tin_chi || 0), 0);

            return {
                courses,
                totalCredits,
                requestedCredits: soTinChi
            };
        } catch (error) {
            console.error('Error in suggestNextSemesterCourses:', error);
            throw error;
        }
    }

    // ─────────────────────────────────────────────────
    // 9. Lịch sử học tập
    // ─────────────────────────────────────────────────
    async getGradeHistory(maSV, hocKy = null) {
        try {
            const pool = await getPool();
            const [result] = await pool.execute('CALL sp_lay_lich_su_hoc_tap(?, ?)', [maSV, hocKy]);
            return result[0];
        } catch (error) {
            console.error('Error in getGradeHistory:', error);
            throw error;
        }
    }

    // ─────────────────────────────────────────────────
    // 10. Lịch sử đăng ký lớp học phần
    // ─────────────────────────────────────────────────
    async getRegistrationHistory(maSV) {
        try {
            const pool = await getPool();
            const [rows] = await pool.execute(`
                SELECT
                    dk.ma_dang_ky,
                    dk.nam_hoc,
                    dk.hoc_ky,
                    dk.loai_dang_ky,
                    dk.ngay_dang_ky,
                    dk.trang_thai AS trang_thai_dang_ky,
                    lhp.ma_lop_hp,
                    lhp.ten_lop_hp,
                    lhp.giang_vien,
                    mh.ma_mon,
                    mh.ten_mon,
                    mh.so_tin_chi
                FROM dang_ky_lop_hp dk
                JOIN lop_hoc_phan lhp ON dk.ma_lop_hp = lhp.ma_lop_hp
                JOIN mon_hoc mh ON lhp.ma_mon = mh.ma_mon
                WHERE dk.ma_sv = ?
                ORDER BY dk.nam_hoc DESC, dk.hoc_ky DESC, dk.ngay_dang_ky DESC
            `, [maSV]);
            return rows;
        } catch (error) {
            console.error('Error in getRegistrationHistory:', error);
            throw error;
        }
    }

    // ─────────────────────────────────────────────────
    // 11. Tiến trình chuẩn CTĐT
    // ─────────────────────────────────────────────────
    async getStandardCurriculum(maSV) {
        try {
            const pool = await getPool();
            const [rows] = await pool.execute(`
                SELECT
                    ttc.hoc_ky_chuan,
                    ttc.thu_tu_uu_tien,
                    ttc.bat_buoc,
                    ttc.nhom_tu_chon,
                    ttc.ghi_chu,
                    ttc.so_mon_phai_chon,
                    mh.ma_mon,
                    mh.ten_mon,
                    mh.so_tin_chi,
                    mh.loai_mon,
                    mh.ty_le_diem_thanh_phan,
                    mh.ty_le_diem_thi
                FROM sinh_vien sv
                JOIN tien_trinh_chuan ttc ON sv.ma_ctdt = ttc.ma_ctdt
                JOIN mon_hoc mh ON ttc.ma_mon = mh.ma_mon
                WHERE sv.ma_sv = ?
                ORDER BY ttc.hoc_ky_chuan, ttc.bat_buoc DESC, ttc.thu_tu_uu_tien
            `, [maSV]);
            return rows;
        } catch (error) {
            console.error('Error in getStandardCurriculum:', error);
            throw error;
        }
    }

    // ─────────────────────────────────────────────────
    // 12. Thống kê học tập
    // ─────────────────────────────────────────────────
    async getStudyStatistics(maSV) {
        try {
            const pool = await getPool();
            const [rows] = await pool.execute(`
                SELECT
                    ? AS ma_sv,

                    COUNT(CASE WHEN trang_thai_hoc != 'Chưa học' THEN 1 END)
                        AS tong_mon_da_hoc,

                    COUNT(CASE WHEN trang_thai_hoc = 'Đã đạt' THEN 1 END)
                        AS so_mon_dat,

                    COUNT(CASE WHEN trang_thai_hoc IN (
                        'Đã học nhưng trượt',
                        'Trượt nhiều lần - cần tư vấn'
                    ) THEN 1 END)
                        AS so_mon_truot,

                    COUNT(CASE WHEN trang_thai_hoc IN (
                        'Đang học',
                        'Đang học (chưa thi)'
                    ) THEN 1 END)
                        AS so_mon_dang_hoc,

                    IFNULL(SUM(CASE WHEN trang_thai_hoc = 'Đã đạt'
                        THEN so_tin_chi ELSE 0 END), 0)
                        AS tong_tin_chi_dat,

                    AVG(CASE WHEN trang_thai_hoc = 'Đã đạt' AND diem_so IS NOT NULL
                        THEN diem_so END)
                        AS diem_so_trung_binh,

                    MAX(hoc_ky_thuc_hien) AS hoc_ky_gan_nhat,
                    MAX(nam_hoc_hoc)       AS nam_hoc_gan_nhat

                FROM view_tien_do_sinh_vien
                WHERE ma_sv = ?
            `, [maSV, maSV]);
            return rows[0] || null;
        } catch (error) {
            console.error('Error in getStudyStatistics:', error);
            throw error;
        }
    }

    // ─────────────────────────────────────────────────
    // 13. Phân tích học lực & cảnh báo (multiple result sets)
    // ─────────────────────────────────────────────────
    async analyzeAcademicPerformance(maSV) {
        try {
            const pool = await getPool();
            const [resultsets] = await pool.execute('CALL sp_phan_tich_hoc_luc(?)', [maSV]);

            return {
                warning:    resultsets[0]?.[0] || null,
                weakCourses: resultsets[1] || [],
                graduation:  resultsets[2]?.[0] || null
            };
        } catch (error) {
            console.error('Error in analyzeAcademicPerformance:', error);
            throw error;
        }
    }

    // ─────────────────────────────────────────────────
    // 14. Cảnh báo học vụ
    // ─────────────────────────────────────────────────
    async getAcademicWarning(maSV) {
        try {
            const pool = await getPool();
            const [rows] = await pool.execute(`
                SELECT * FROM view_canh_bao_hoc_vu WHERE ma_sv = ?
            `, [maSV]);
            return rows[0] || null;
        } catch (error) {
            console.error('Error in getAcademicWarning:', error);
            throw error;
        }
    }

    // ─────────────────────────────────────────────────
    // 15. Phân tích điểm yếu
    // ─────────────────────────────────────────────────
    async getWeakCourses(maSV) {
        try {
            const pool = await getPool();
            const [rows] = await pool.execute(`
                SELECT *
                FROM view_phan_tich_diem_yeu
                WHERE ma_sv = ?
                ORDER BY so_lan_truot DESC, diem_trung_binh ASC
            `, [maSV]);
            return rows;
        } catch (error) {
            console.error('Error in getWeakCourses:', error);
            throw error;
        }
    }

    // ─────────────────────────────────────────────────
    // 16. Dự đoán tốt nghiệp
    // ─────────────────────────────────────────────────
    async getGraduationPrediction(maSV) {
        try {
            const pool = await getPool();
            const [rows] = await pool.execute(`
                SELECT * FROM view_du_doan_tot_nghiep WHERE ma_sv = ?
            `, [maSV]);
            return rows[0] || null;
        } catch (error) {
            console.error('Error in getGraduationPrediction:', error);
            throw error;
        }
    }

    // ─────────────────────────────────────────────────
    // 17. Môn có thể đăng ký
    // ─────────────────────────────────────────────────
    async getAvailableCourses(maSV, hocKyThucTe = null) {
        try {
            const pool = await getPool();
            const [result] = await pool.execute('CALL sp_lay_mon_co_the_dang_ky(?, ?)', [maSV, hocKyThucTe]);
            return result[0];
        } catch (error) {
            console.error('Error in getAvailableCourses:', error);
            throw error;
        }
    }

    // ─────────────────────────────────────────────────
    // 18. Kết quả lần học cuối
    // ─────────────────────────────────────────────────
    async getLatestResults(maSV) {
        try {
            const pool = await getPool();
            const [rows] = await pool.execute(`
                SELECT
                    kq.ma_mon,
                    mh.ten_mon,
                    mh.so_tin_chi,
                    kq.lan_hoc,
                    kq.nam_hoc,
                    kq.hoc_ky,
                    kq.diem_thanh_phan,
                    kq.diem_thi,
                    kq.diem_cuoi,
                    kq.diem_chu,
                    kq.diem_so,
                    kq.trang_thai,
                    kq.ngay_cap_nhat
                FROM view_ket_qua_cuoi kq
                JOIN mon_hoc mh ON kq.ma_mon = mh.ma_mon
                WHERE kq.ma_sv = ?
                ORDER BY kq.hoc_ky, mh.ten_mon
            `, [maSV]);
            return rows;
        } catch (error) {
            console.error('Error in getLatestResults:', error);
            throw error;
        }
    }

    // ─────────────────────────────────────────────────
    // 19. Tính lại GPA
    // ─────────────────────────────────────────────────
    async recalculateGPA(maSV = null) {
        try {
            const pool = await getPool();
            await pool.execute('CALL sp_tinh_lai_gpa(?)', [maSV]);
            return { success: true, message: 'GPA đã được tính lại thành công' };
        } catch (error) {
            console.error('Error in recalculateGPA:', error);
            throw error;
        }
    }

    // ─────────────────────────────────────────────────
    // 20. TOÀN BỘ thông tin cho chatbot
    // ─────────────────────────────────────────────────
    async getFullStudentInfo(maSV) {
        try {
            const [
                details,
                overview,
                statistics,
                gpaBySemester,
                progress,
                debtCourses,
                gradeHistory,
                registrationHistory,
                standardCurriculum,
                academicWarning,
                weakCourses,
                graduationPrediction,
                availableCourses,
                latestResults
            ] = await Promise.all([
                this.getStudentDetails(maSV),
                this.getStudentOverview(maSV),
                this.getStudyStatistics(maSV),
                this.getGPABySemester(maSV),
                this.getStudyProgress(maSV),
                this.getDebtCourses(maSV),
                this.getGradeHistory(maSV),
                this.getRegistrationHistory(maSV),
                this.getStandardCurriculum(maSV),
                this.getAcademicWarning(maSV),
                this.getWeakCourses(maSV),
                this.getGraduationPrediction(maSV),
                this.getAvailableCourses(maSV),
                this.getLatestResults(maSV)
            ]);

            return {
                details,
                overview,
                statistics,
                gpaBySemester,
                progress,
                standardCurriculum,
                debtCourses,
                gradeHistory,
                latestResults,
                registrationHistory,
                availableCourses,
                academicWarning,
                weakCourses,
                graduationPrediction
            };
        } catch (error) {
            console.error('Error in getFullStudentInfo:', error);
            throw error;
        }
    }
}

module.exports = new StudentService();