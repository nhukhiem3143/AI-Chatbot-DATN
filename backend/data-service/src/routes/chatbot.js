const express = require('express');
const router = express.Router();
const axios = require('axios');
const academicService = require('../services/academicService');
const tuitionService = require('../services/tuitionService');
const examService = require('../services/examService');
const chatService = require('../services/chatService');
const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://ai-service:8000';
const { getPool } = require('../config/database');
const apiLogger = require('../middleware/apiLogger'); 
router.use(apiLogger);
// ─────────────────────────────────────────────────────────────────────────────
// HELPER GỌN PAYLOAD CHO API NHÓM (chỉ dùng ở section 6; service & endpoint lẻ không đổi)
// Nguyên tắc: KHÔNG xóa dữ liệu. Chỉ gom phần KHÔNG ĐỔI (lặp y nguyên) lên một chỗ.
// ─────────────────────────────────────────────────────────────────────────────
// Bỏ key khỏi object / từng phần tử của array (dùng để đưa ma_sv lên đầu data, không mất thông tin)
const omitKeys = (x, keys) => {
    if (Array.isArray(x)) return x.map(r => omitKeys(r, keys));
    if (x && typeof x === 'object') { const o = { ...x }; keys.forEach(k => delete o[k]); return o; }
    return x;
};
const sameValue = (a, b) => a === b || (a instanceof Date && b instanceof Date && a.getTime() === b.getTime());
// Với bảng nhiều dòng: field nào có CÙNG giá trị ở mọi dòng -> đưa lên "common", mỗi dòng chỉ giữ field thay đổi.
// Ghép lại: { ...common, ...item } = dòng gốc. Shape luôn là { common, items }. (<2 dòng thì không gom.)
const hoistConstants = (rows) => {
    if (!Array.isArray(rows)) return rows;
    const items = omitKeys(rows, ['ma_sv']); // ma_sv đã nằm ở đầu data
    if (items.length < 2) return { common: {}, items };
    const common = {};
    for (const k of Object.keys(items[0])) {
        if (items.every(r => k in r && sameValue(r[k], items[0][k]))) common[k] = items[0][k];
    }
    return { common, items: omitKeys(items, Object.keys(common)) };
};

// ─────────────────────────────────────────────────────────────────────────────
// 1. API TỔNG HỢP CHO LLM
// ─────────────────────────────────────────────────────────────────────────────
router.post('/query', async (req, res) => {
    try {
        const { ma_sv, query } = req.body;
        if (!ma_sv) return res.status(400).json({ error: 'Thiếu mã sinh viên' });
        const studentData = await academicService.getFullStudentInfo(ma_sv);
        res.json({ success: true, ma_sv, query, data: studentData });
    } catch (error) { res.status(500).json({ error: error.message }); }
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. API GET LẺ (GIỮ NGUYÊN TOÀN BỘ CỦA BẠN)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/student/:ma_sv/overview', async (req, res) => {
    try { res.json({ success: true, data: await academicService.getStudentOverview(req.params.ma_sv) }); } catch (e) { res.status(500).json({ error: e.message }); }
});
router.get('/student/:ma_sv/details', async (req, res) => {
    try { res.json({ success: true, data: await academicService.getStudentDetails(req.params.ma_sv) }); } catch (e) { res.status(500).json({ error: e.message }); }
});
router.get('/student/:ma_sv/statistics', async (req, res) => {
    try { res.json({ success: true, data: await academicService.getStudyStatistics(req.params.ma_sv) }); } catch (e) { res.status(500).json({ error: e.message }); }
});
router.get('/student/:ma_sv/debt-courses', async (req, res) => {
    try { res.json({ success: true, data: await academicService.getDebtCourses(req.params.ma_sv) }); } catch (e) { res.status(500).json({ error: e.message }); }
});
router.get('/student/:ma_sv/progress', async (req, res) => {
    try { res.json({ success: true, data: await academicService.getStudyProgress(req.params.ma_sv) }); } catch (e) { res.status(500).json({ error: e.message }); }
});
router.get('/student/:ma_sv/available-courses', async (req, res) => {
    try {
        const hocKy = req.query.hoc_ky ? parseInt(req.query.hoc_ky) : null;
        res.json({ success: true, data: await academicService.getAvailableCourses(req.params.ma_sv, hocKy) });
    } catch (e) { res.status(500).json({ error: e.message }); }
});
router.get('/student/:ma_sv/curriculum', async (req, res) => {
    try { res.json({ success: true, data: await academicService.getStandardCurriculum(req.params.ma_sv) }); } catch (e) { res.status(500).json({ error: e.message }); }
});
router.get('/student/:ma_sv/grades', async (req, res) => {
    try {
        const hocKy = req.query.hoc_ky ? parseInt(req.query.hoc_ky) : null;
        res.json({ success: true, data: await academicService.getGradeHistory(req.params.ma_sv, hocKy) });
    } catch (e) { res.status(500).json({ error: e.message }); }
});
router.get('/student/:ma_sv/latest-results', async (req, res) => {
    try { res.json({ success: true, data: await academicService.getLatestResults(req.params.ma_sv) }); } catch (e) { res.status(500).json({ error: e.message }); }
});
router.get('/student/:ma_sv/registrations', async (req, res) => {
    try { res.json({ success: true, data: await academicService.getRegistrationHistory(req.params.ma_sv) }); } catch (e) { res.status(500).json({ error: e.message }); }
});
router.get('/student/:ma_sv/gpa', async (req, res) => {
    try { res.json({ success: true, data: await academicService.getGPAInfo(req.params.ma_sv) }); } catch (e) { res.status(500).json({ error: e.message }); }
});
router.get('/student/:ma_sv/warning', async (req, res) => {
    try { res.json({ success: true, data: await academicService.getAcademicWarning(req.params.ma_sv) }); } catch (e) { res.status(500).json({ error: e.message }); }
});
router.get('/student/:ma_sv/weak-courses', async (req, res) => {
    try { res.json({ success: true, data: await academicService.getWeakCourses(req.params.ma_sv) }); } catch (e) { res.status(500).json({ error: e.message }); }
});
router.get('/student/:ma_sv/graduation', async (req, res) => {
    try { res.json({ success: true, data: await academicService.getGraduationPrediction(req.params.ma_sv) }); } catch (e) { res.status(500).json({ error: e.message }); }
});
router.get('/student/:ma_sv/analyze', async (req, res) => {
    try { res.json({ success: true, data: await academicService.analyzeAcademicPerformance(req.params.ma_sv) }); } catch (e) { res.status(500).json({ error: e.message }); }
});
router.get('/student/:ma_sv/full', async (req, res) => {
    try { res.json({ success: true, data: await academicService.getFullStudentInfo(req.params.ma_sv) }); } catch (e) { res.status(500).json({ error: e.message }); }
});
router.get('/student/:ma_sv/tuition', async (req, res) => {
    try { res.json({ success: true, data: await tuitionService.getTuitionByStudent(req.params.ma_sv) }); } catch (e) { res.status(500).json({ error: e.message }); }
});
router.get('/student/:ma_sv/exams', async (req, res) => {
    try { res.json({ success: true, data: await examService.getUpcomingExams(req.params.ma_sv) }); } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. API POST (TÍNH TOÁN)
// ─────────────────────────────────────────────────────────────────────────────
router.post('/student/:ma_sv/suggest', async (req, res) => {
    try {
        const { so_tin_chi, uu_tien_mon_no } = req.body;
        res.json({ success: true, data: await academicService.suggestNextSemesterCourses(req.params.ma_sv, so_tin_chi, uu_tien_mon_no !== false) });
    } catch (e) { res.status(500).json({ error: e.message }); }
});
router.post('/student/:ma_sv/recalculate-gpa', async (req, res) => {
    try { res.json({ success: true, ...(await academicService.recalculateGPA(req.params.ma_sv)) }); } catch (e) { res.status(500).json({ error: e.message }); }
});
router.post('/admin/recalculate-gpa-all', async (req, res) => {
    try { res.json({ success: true, ...(await academicService.recalculateGPA(null)) }); } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─────────────────────────────────────────────────────────────────────────────
// 4. API QUẢN LÝ CHAT & HANDOFF
// ─────────────────────────────────────────────────────────────────────────────
router.post('/chat', async (req, res) => {
    try {
        const { user_id, ma_sv, message, role, conversation_id, ho_ten } = req.body;
        // Lấy cả convId và messageId
        const result = await chatService.saveMessage({ 
            userId: user_id, maSv: ma_sv, message, role, conversationId: conversation_id, hoTen: ho_ten 
        });
        res.json({ 
            success: true, 
            conversation_id: result.convId, 
            message_id: result.messageId 
        });
    } catch (e) { 
        console.error("Lỗi lưu tin nhắn:", e);
        res.status(500).json({ success: false, message: 'Lỗi lưu tin nhắn' }); 
    }
});
router.post('/request-human', async (req, res) => {
    try { await chatService.requestHumanSupport(req.body.conversation_id); res.json({ success: true, message: 'Đã kết nối Cố vấn' }); }
    catch (e) { res.status(500).json({ error: e.message }); }
});
router.get('/conversations/:user_id', async (req, res) => {
    try { res.json({ success: true, data: await chatService.getConversationsByUser(req.params.user_id) }); } catch (e) { res.status(500).json({ error: e.message }); }
});
router.get('/messages/:conversation_id', async (req, res) => {
    try { res.json({ success: true, data: await chatService.getMessagesByConversation(req.params.conversation_id) }); } catch (e) { res.status(500).json({ error: e.message }); }
});

// ─────────────────────────────────────────────────────────────────────────────
// 5. API GỢI Ý CÂU HỎI (PROXY SANG PYTHON)
// ─────────────────────────────────────────────────────────────────────────────
router.post('/suggest', async (req, res) => {
    try {
        const { message, answer, history, logged_in } = req.body;
        const response = await axios.post(`${AI_SERVICE_URL}/api/suggest`, {
            message,
            answer,
            history: history || [],
            logged_in: logged_in || false
        });
        res.json(response.data);
    } catch (error) {
        console.error("Lỗi gọi AI suggest:", error.message);
        res.json({ suggestions: [] });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// 6. CÁC API NHÓM (GỘP DÀNH RIÊNG CHO CHATBOT TỐI ƯU)
// ─────────────────────────────────────────────────────────────────────────────

// Nhóm 1: Hồ sơ & Tổng quan
router.get('/student/:ma_sv/profile-group', async (req, res) => {
    try {
        const ma_sv = req.params.ma_sv;
        const [details, overview, statistics] = await Promise.all([
            academicService.getStudentDetails(ma_sv),
            academicService.getStudentOverview(ma_sv),
            academicService.getStudyStatistics(ma_sv)
        ]);
        res.json({ success: true, data: {
            ma_sv,
            details: omitKeys(details, ['ma_sv']),
            overview: omitKeys(overview, ['ma_sv']),
            statistics: omitKeys(statistics, ['ma_sv'])
        } });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// Nhóm 2: Học lực & Điểm số
router.get('/student/:ma_sv/academic-group', async (req, res) => {
    try {
        const ma_sv = req.params.ma_sv;
        const [gpa, grades, warning, weakCourses, graduation] = await Promise.all([
            academicService.getGPAInfo(ma_sv),
            academicService.getGradeHistory(ma_sv),
            academicService.getAcademicWarning(ma_sv),
            academicService.getWeakCourses(ma_sv),
            academicService.getGraduationPrediction(ma_sv)
        ]);
        res.json({ success: true, data: {
            ma_sv,
            gpa: { ...gpa, student: omitKeys(gpa.student, ['ma_sv']) },
            grades: hoistConstants(grades),
            warning: omitKeys(warning, ['ma_sv']),
            weakCourses: hoistConstants(weakCourses),
            graduation: omitKeys(graduation, ['ma_sv'])
        } });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// Nhóm 3: Tiến độ & Môn học
router.get('/student/:ma_sv/progress-group', async (req, res) => {
    try {
        const ma_sv = req.params.ma_sv;
        const hocKy = req.query.hoc_ky ? parseInt(req.query.hoc_ky) : null;
        const [progress, debtCourses, curriculum, availableCourses, registrations, suggestedCourses] = await Promise.all([
            academicService.getStudyProgress(ma_sv),
            academicService.getDebtCourses(ma_sv),
            academicService.getStandardCurriculum(ma_sv),
            academicService.getAvailableCourses(ma_sv, hocKy),
            academicService.getRegistrationHistory(ma_sv),
            academicService.suggestNextSemesterCourses(ma_sv, null, true)
        ]);
        res.json({ 
            success: true, 
            data: { 
                tien_do: progress, 
                mon_no: debtCourses, 
                chuong_trinh: curriculum, 
                mon_co_the_dang_ky: availableCourses, 
                mon_da_dang_ky: registrations, // Đổi tên cho rõ ràng
                goi_y_dang_ky: suggestedCourses 
            } 
        });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// Nhóm 4: Tài chính (Học phí)
router.get('/student/:ma_sv/financial-group', async (req, res) => {
    try {
        const ma_sv = req.params.ma_sv;
        const { common, items } = hoistConstants(await tuitionService.getTuitionByStudent(ma_sv));
        res.json({ success: true, data: { ma_sv, common, items } });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// Nhóm 5: Lịch trình (Lịch thi)
router.get('/student/:ma_sv/schedule-group', async (req, res) => {
    try {
        const data = await examService.getUpcomingExams(req.params.ma_sv);
        // Trả về object bọc ngoài, ghi rõ đây là "Danh sách môn thi"
        res.json({ success: true, data: { danh_sach_mon_thi: data } });
    } catch (e) { res.status(500).json({ error: e.message }); }
});


// ==========================================================
// 6. RICH SNAPSHOT (ẢNH CHỤP NHANH TOÀN DIỆN - DÀNH CHO BOT)
// ==========================================================
router.get('/student/:ma_sv/rich-snapshot', async (req, res) => {
    try {
        const ma_sv = req.params.ma_sv;
        
        // Gọi song song 6 nhóm API (thêm suggestedCourses)
        const [academic, progress, financial, schedule, profile, suggestedCourses] = await Promise.all([
            academicService.getStudentOverview(ma_sv).catch(() => null), // GPA, tín chỉ, cảnh báo
            academicService.getDebtCourses(ma_sv).catch(() => []),       // Môn nợ
            tuitionService.getTuitionByStudent(ma_sv).catch(() => []),   // Học phí
            examService.getUpcomingExams(ma_sv).catch(() => []),         // Lịch thi
            academicService.getStudentDetails(ma_sv).catch(() => null),  // Họ tên, ngành
            academicService.suggestNextSemesterCourses(ma_sv, null, true).catch(() => ({ courses: [] })) // Gợi ý môn
        ]);

        // Lấy các môn đang học trong kỳ hiện tại (từ progress hoặc lấy 3 môn mới nhất)
        const currentCourses = await academicService.getRegistrationHistory(ma_sv).catch(() => []);
        const latestHocKy = currentCourses.length > 0 ? currentCourses[0].hoc_ky : null;
        const currentSemesterCourses = latestHocKy 
            ? currentCourses.filter(c => c.hoc_ky === latestHocKy && c.trang_thai_dang_ky === 'Đã duyệt').slice(0, 5)
            : [];

        // Xây dựng Rich Snapshot gọn nhẹ
        const richSnapshot = {
            thong_tin: {
                ho_ten: profile?.ho_ten || academic?.ho_ten,
                ma_ctdt: profile?.ma_ctdt,
                nganh: profile?.ten_nganh,
                nam_nhap_hoc: profile?.nam_nhap_hoc,
                trang_thai: profile?.trang_thai
            },
            hoc_luc: {
                gpa_tich_luy: academic?.gpa_tich_luy,
                xep_loai: academic?.xep_loai_hoc_luc,
                tin_chi_da_dat: academic?.tin_chi_da_dat,
                tong_tin_chi_yeu_cau: academic?.tong_tin_chi_yeu_cau,
                muc_canh_bao: academic?.muc_canh_bao,
                hoc_ky_hien_tai: academic?.hoc_ky_hien_tai_uoc_tinh
            },
            mon_no: (progress || []).slice(0, 3).map(d => ({
                ten_mon: d.ten_mon,
                so_lan_da_hoc: d.so_lan_da_hoc,
                ly_do: d.ly_do_no
            })),
            mon_dang_hoc: currentSemesterCourses.map(c => ({
                ten_mon: c.ten_mon,
                ma_lop_hp: c.ma_lop_hp
            })),
            hoc_phi: financial && financial.length > 0 ? {
                con_no: financial[0].con_no,
                han_chot: financial[0].han_chot,
                trang_thai: financial[0].tinh_trang_dong_phi
            } : null,
            lich_thi: (schedule || []).slice(0, 3).map(e => ({
                ten_mon: e.ten_mon,
                ngay_thi: e.ngay_thi,
                phong_thi: e.phong_thi
            })),
            // ===== BỔ SUNG PHẦN GỢI Ý MÔN =====
            goi_y_mon: (suggestedCourses.courses || []).map(c => ({
                ma_mon: c.ma_mon,
                ten_mon: c.ten_mon,
                so_tin_chi: c.so_tin_chi,
                hoc_ky_chuan: c.hoc_ky_chuan,
                bat_buoc: c.bat_buoc,
                nhom_tu_chon: c.nhom_tu_chon,
                muc_uu_tien: c.muc_uu_tien,
                ly_do_goi_y: c.ly_do_goi_y,
                hoc_ky_goi_y: c.hoc_ky_goi_y
            }))
        };

        res.json({ success: true, data: richSnapshot });
    } catch (error) { 
        console.error("Lỗi rich-snapshot:", error);
        res.status(500).json({ error: error.message }); 
    }
});

router.post('/chat/title', async (req, res) => {
    try {
        const { conversation_id, title } = req.body;
        const pool = await getPool();
        const [result] = await pool.query('UPDATE chat_conversations SET title = ? WHERE conversation_id = ?', [title, conversation_id]);
        
        if (result.affectedRows > 0) {
            console.log(`✅ [DB] Đã cập nhật title cho ${conversation_id} thành công: ${title}`);
        } else {
            console.log(`⚠️ [DB] Không tìm thấy hội thoại ${conversation_id} để cập nhật title!`);
        }
        res.json({ success: true });
    } catch (e) { 
        res.status(500).json({ error: e.message }); 
    }
});

module.exports = router;