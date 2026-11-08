const express = require('express');
const router = express.Router();
const axios = require('axios');
const academicService = require('../services/academicService');
const tuitionService = require('../services/tuitionService');
const examService = require('../services/examService');
const chatService = require('../services/chatService');
const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://ai-service:8000';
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
// 2. API GET (GIỮ NGUYÊN TOÀN BỘ CỦA BẠN + THÊM MỚI)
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

// Học phí & Lịch thi (Mới)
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
        const convId = await chatService.saveMessage({ userId: user_id, maSv: ma_sv, message, role, conversationId: conversation_id, hoTen: ho_ten });
        res.json({ success: true, conversation_id: convId });
    } catch (e) { res.status(500).json({ success: false, message: 'Lỗi lưu tin nhắn' }); }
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

module.exports = router;