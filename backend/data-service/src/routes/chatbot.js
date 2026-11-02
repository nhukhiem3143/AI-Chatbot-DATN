// =====================================================
// routes/chatbot.js
// API routes cho chatbot
// CẬP NHẬT: Thêm đầy đủ route mới, sửa lỗi method
// =====================================================

const express = require('express');
const router = express.Router();
const studentService = require('../services/studentService');

// ─── Helper: Kiểm tra sinh viên ───────────────────────────────────────────────
async function requireStudent(ma_sv, res) {
    const exists = await studentService.checkStudentExists(ma_sv);
    if (!exists) {
        res.status(404).json({
            error: 'Không tìm thấy sinh viên',
            message: `Không tìm thấy sinh viên với mã: ${ma_sv}`
        });
    }
    return exists;
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/chatbot/query
// Endpoint chính cho chatbot – trả toàn bộ dữ liệu SV cho LLM xử lý
// Body: { ma_sv: "HN231KTCN001", query: "Tôi đang học năm mấy?" }
// ─────────────────────────────────────────────────────────────────────────────
router.post('/query', async (req, res) => {
    try {
        const { ma_sv, query } = req.body;

        if (!ma_sv) {
            return res.status(400).json({
                error: 'Thiếu mã sinh viên',
                message: 'Vui lòng cung cấp mã sinh viên'
            });
        }

        if (!await requireStudent(ma_sv, res)) return;

        const studentData = await studentService.getFullStudentInfo(ma_sv);

        res.json({
            success: true,
            ma_sv,
            query,
            data: studentData,
            metadata: {
                timestamp: new Date().toISOString(),
                query_type: 'full_info'
            }
        });
    } catch (error) {
        console.error('Error in POST /query:', error);
        res.status(500).json({ error: 'Lỗi server', message: error.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/chatbot/student/:ma_sv/overview
// Thông tin tổng quan (view_bao_cao_tong_hop qua SP sp_lay_thong_tin_sinh_vien)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/student/:ma_sv/overview', async (req, res) => {
    try {
        const { ma_sv } = req.params;
        const data = await studentService.getStudentOverview(ma_sv);
        if (!data) return res.status(404).json({ error: 'Không tìm thấy sinh viên' });
        res.json({ success: true, data });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/chatbot/student/:ma_sv/details
// Thông tin chi tiết: SV + CTĐT + ngành + hệ + chuyên ngành
// ─────────────────────────────────────────────────────────────────────────────
router.get('/student/:ma_sv/details', async (req, res) => {
    try {
        const { ma_sv } = req.params;
        const data = await studentService.getStudentDetails(ma_sv);
        if (!data) return res.status(404).json({ error: 'Không tìm thấy sinh viên' });
        res.json({ success: true, data });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/chatbot/student/:ma_sv/debt-courses
// Danh sách môn nợ (SP sp_lay_danh_sach_mon_no)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/student/:ma_sv/debt-courses', async (req, res) => {
    try {
        const { ma_sv } = req.params;
        const data = await studentService.getDebtCourses(ma_sv);
        res.json({ success: true, count: data.length, data });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/chatbot/student/:ma_sv/progress
// Tiến độ học tập (SP sp_lay_tien_do_hoc_tap)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/student/:ma_sv/progress', async (req, res) => {
    try {
        const { ma_sv } = req.params;
        const data = await studentService.getStudyProgress(ma_sv);
        res.json({ success: true, count: data.length, data });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/chatbot/student/:ma_sv/gpa
// GPA từng kỳ (view_gpa_sinh_vien + bảng gpa_sinh_vien)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/student/:ma_sv/gpa', async (req, res) => {
    try {
        const { ma_sv } = req.params;
        const [gpaView, gpaBySemester] = await Promise.all([
            studentService.getGPAInfo(ma_sv),
            studentService.getGPABySemester(ma_sv)
        ]);
        res.json({
            success: true,
            data: {
                history_view: gpaView,      // Từ view_gpa_sinh_vien
                by_semester: gpaBySemester  // Từ bảng gpa_sinh_vien
            }
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/chatbot/student/:ma_sv/suggest
// Gợi ý môn học kỳ tiếp (SP sp_goi_y_mon_hoc_ky_tiep)
// Body: { so_tin_chi: 18, uu_tien_mon_no: true }
// ─────────────────────────────────────────────────────────────────────────────
router.post('/student/:ma_sv/suggest', async (req, res) => {
    try {
        const { ma_sv } = req.params;
        const { so_tin_chi, uu_tien_mon_no } = req.body;

        if (!await requireStudent(ma_sv, res)) return;

        const credits = so_tin_chi || null;
        if (credits !== null && (credits < 1 || credits > 30)) {
            return res.status(400).json({
                error: 'Số tín chỉ không hợp lệ',
                message: 'Số tín chỉ phải từ 1 đến 30'
            });
        }

        const data = await studentService.suggestNextSemesterCourses(
            ma_sv,
            credits,
            uu_tien_mon_no !== false
        );

        res.json({ success: true, data });
    } catch (error) {
        console.error('Error in POST /suggest:', error);
        res.status(500).json({ error: 'Lỗi server', message: error.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/chatbot/student/:ma_sv/grades
// Lịch sử điểm (SP sp_lay_lich_su_hoc_tap)
// Query: ?hoc_ky=2 (tuỳ chọn, bỏ trống = tất cả kỳ)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/student/:ma_sv/grades', async (req, res) => {
    try {
        const { ma_sv } = req.params;
        const hocKy = req.query.hoc_ky ? parseInt(req.query.hoc_ky) : null;
        const data = await studentService.getGradeHistory(ma_sv, hocKy);
        res.json({ success: true, count: data.length, data });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/chatbot/student/:ma_sv/latest-results
// Kết quả lần học cuối (view_ket_qua_cuoi)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/student/:ma_sv/latest-results', async (req, res) => {
    try {
        const { ma_sv } = req.params;
        const data = await studentService.getLatestResults(ma_sv);
        res.json({ success: true, count: data.length, data });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/chatbot/student/:ma_sv/statistics
// Thống kê học tập tổng hợp
// ─────────────────────────────────────────────────────────────────────────────
router.get('/student/:ma_sv/statistics', async (req, res) => {
    try {
        const { ma_sv } = req.params;
        const data = await studentService.getStudyStatistics(ma_sv);
        if (!data) return res.status(404).json({ error: 'Không tìm thấy thống kê' });
        res.json({ success: true, data });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/chatbot/student/:ma_sv/curriculum
// Tiến trình chuẩn của CTĐT
// ─────────────────────────────────────────────────────────────────────────────
router.get('/student/:ma_sv/curriculum', async (req, res) => {
    try {
        const { ma_sv } = req.params;
        const data = await studentService.getStandardCurriculum(ma_sv);
        res.json({ success: true, count: data.length, data });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/chatbot/student/:ma_sv/warning
// Cảnh báo học vụ (view_canh_bao_hoc_vu)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/student/:ma_sv/warning', async (req, res) => {
    try {
        const { ma_sv } = req.params;
        const data = await studentService.getAcademicWarning(ma_sv);
        if (!data) return res.status(404).json({ error: 'Không tìm thấy dữ liệu cảnh báo' });
        res.json({ success: true, data });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/chatbot/student/:ma_sv/weak-courses
// Phân tích môn học yếu/trượt (view_phan_tich_diem_yeu)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/student/:ma_sv/weak-courses', async (req, res) => {
    try {
        const { ma_sv } = req.params;
        const data = await studentService.getWeakCourses(ma_sv);
        res.json({ success: true, count: data.length, data });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/chatbot/student/:ma_sv/graduation
// Dự đoán tốt nghiệp (view_du_doan_tot_nghiep)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/student/:ma_sv/graduation', async (req, res) => {
    try {
        const { ma_sv } = req.params;
        const data = await studentService.getGraduationPrediction(ma_sv);
        if (!data) return res.status(404).json({ error: 'Không tìm thấy dữ liệu tốt nghiệp' });
        res.json({ success: true, data });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/chatbot/student/:ma_sv/analyze
// Phân tích học lực tổng hợp (SP sp_phan_tich_hoc_luc)
// Gộp: cảnh báo + môn yếu + dự đoán TN
// ─────────────────────────────────────────────────────────────────────────────
router.get('/student/:ma_sv/analyze', async (req, res) => {
    try {
        const { ma_sv } = req.params;
        if (!await requireStudent(ma_sv, res)) return;

        const data = await studentService.analyzeAcademicPerformance(ma_sv);
        res.json({ success: true, data });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/chatbot/student/:ma_sv/available-courses
// Môn có thể đăng ký (SP sp_lay_mon_co_the_dang_ky)
// Query: ?hoc_ky=2 (tuỳ chọn)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/student/:ma_sv/available-courses', async (req, res) => {
    try {
        const { ma_sv } = req.params;
        const hocKy = req.query.hoc_ky ? parseInt(req.query.hoc_ky) : null;
        const data = await studentService.getAvailableCourses(ma_sv, hocKy);
        res.json({ success: true, count: data.length, data });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/chatbot/student/:ma_sv/registrations
// Lịch sử đăng ký lớp học phần
// ─────────────────────────────────────────────────────────────────────────────
router.get('/student/:ma_sv/registrations', async (req, res) => {
    try {
        const { ma_sv } = req.params;
        const data = await studentService.getRegistrationHistory(ma_sv);
        res.json({ success: true, count: data.length, data });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/chatbot/student/:ma_sv/full
// Toàn bộ thông tin cho chatbot (tất cả data)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/student/:ma_sv/full', async (req, res) => {
    try {
        const { ma_sv } = req.params;
        const data = await studentService.getFullStudentInfo(ma_sv);
        res.json({ success: true, data });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/chatbot/student/:ma_sv/recalculate-gpa
// Tính lại GPA cho 1 sinh viên (SP sp_tinh_lai_gpa)
// ─────────────────────────────────────────────────────────────────────────────
router.post('/student/:ma_sv/recalculate-gpa', async (req, res) => {
    try {
        const { ma_sv } = req.params;
        if (!await requireStudent(ma_sv, res)) return;

        const result = await studentService.recalculateGPA(ma_sv);
        res.json({ success: true, ...result });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/chatbot/admin/recalculate-gpa-all
// Tính lại GPA toàn bộ sinh viên (admin only)
// ─────────────────────────────────────────────────────────────────────────────
router.post('/admin/recalculate-gpa-all', async (req, res) => {
    try {
        const result = await studentService.recalculateGPA(null);
        res.json({ success: true, ...result });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/chatbot/generate-title
// Tạo tiêu đề ngắn cho conversation — dùng DeepSeek, gọi ở backend để tránh CORS
// Body: { question: "câu hỏi..." }
// ─────────────────────────────────────────────────────────────────────────────
router.post('/generate-title', async (req, res) => {
    try {
        const { question } = req.body;
        if (!question) {
            return res.status(400).json({ error: 'Thiếu question', title: '' });
        }
 
        const apiKey = process.env.DEEPSEEK_API_KEY;
        const apiUrl = process.env.DEEPSEEK_API_URL; // Lấy từ .env

        if (!apiKey || !apiUrl) {
            console.error('🟡 [generate-title] Thiếu cấu hình DeepSeek trong .env');
            return res.status(200).json({ success: false, title: question.slice(0, 50) });
        }
 
        const response = await fetch(apiUrl, { // Dùng biến apiUrl
            method : 'POST',
            headers: {
                'Content-Type' : 'application/json',
                'Authorization': `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
                model      : 'deepseek-chat',
                max_tokens : 30,
                temperature: 0,
                messages   : [{
                    role   : 'user',
                    content: `Tóm tắt câu hỏi sau thành tiêu đề ngắn tối đa 6 từ tiếng Việt, chỉ trả về tiêu đề:\n"${question}"`,
                }],
            }),
        });
 
        console.log('📡 [generate-title] DeepSeek status:', response.status);
        const data = await response.json();
        console.log('📦 [generate-title] DeepSeek response:', JSON.stringify(data));
 
        const title = (data?.choices?.[0]?.message?.content ?? '')
            .trim()
            .replace(/^["']|["']$/g, '')
            .slice(0, 80)
            || question.slice(0, 50);
 
        console.log('✅ [generate-title] Title tạo được:', title);
        res.json({ success: true, title });
    } catch (error) {
        console.error('🔴 [generate-title] Lỗi:', error.message || error);
        res.status(200).json({ success: false, title: req.body.question?.slice(0, 50) || '' });
    }
});

/**
 * ========================================
 * 💬 CHAT MESSAGE MANAGEMENT ROUTES
 * (Thay thế: api/chat.py, api/conversations.py, api/users.py, api/admin.py)
 * ========================================
 */

const chatService = require('../services/chatService');

/**
 * ========================================
 * 📝 MESSAGE & CHAT ENDPOINTS
 * ========================================
 */

/**
 * POST /api/chatbot/chat
 * Lưu tin nhắn + quản lý conversation
 * Body: {user_id, ma_sv?, message, role, conversation_id?, ho_ten?}
 * Return: {success, conversation_id}
 */
router.post('/chat', async (req, res) => {
    try {
        const {
            user_id,
            ma_sv,
            message,
            role,
            conversation_id,
            ho_ten
        } = req.body;

        // Validate
        if (!user_id || !message || !role) {
            return res.status(400).json({
                success: false,
                message: 'Thiếu user_id, message, hoặc role'
            });
        }

        // Lưu message
        const convId = await chatService.saveMessage({
            userId: user_id,
            maSv: ma_sv,
            message,
            role,
            conversationId: conversation_id,
            hoTen: ho_ten
        });

        res.json({
            success: true,
            conversation_id: convId
        });
    } catch (error) {
        console.error('❌ [POST /chat]', error.message);
        res.status(500).json({
            success: false,
            message: 'Lỗi lưu tin nhắn'
        });
    }
});

/**
 * ========================================
 * 💬 CONVERSATION ENDPOINTS
 * ========================================
 */

/**
 * GET /api/chatbot/conversations/:user_id
 * Lấy danh sách hội thoại của user
 */
router.get('/conversations/:user_id', async (req, res) => {
    try {
        const { user_id } = req.params;
        const conversations = await chatService.getConversationsByUser(user_id);
        
        res.json({
            success: true,
            data: conversations
        });
    } catch (error) {
        console.error('❌ [GET /conversations/:user_id]', error.message);
        res.status(500).json({
            success: false,
            message: 'Lỗi lấy danh sách hội thoại'
        });
    }
});

/**
 * POST /api/chatbot/conversations
 * Tạo cuộc hội thoại mới
 * Body: {user_id, ma_sv?, title?}
 */
router.post('/conversations', async (req, res) => {
    try {
        const { user_id, ma_sv, title } = req.body;

        if (!user_id) {
            return res.status(400).json({
                success: false,
                message: 'Thiếu user_id'
            });
        }

        const convId = await chatService.createConversation(
            user_id,
            ma_sv,
            title || 'Hội thoại mới'
        );

        res.json({
            success: true,
            conversation_id: convId
        });
    } catch (error) {
        console.error('❌ [POST /conversations]', error.message);
        res.status(500).json({
            success: false,
            message: 'Lỗi tạo hội thoại'
        });
    }
});

/**
 * GET /api/chatbot/messages/:conversation_id
 * Lấy toàn bộ tin nhắn trong 1 conversation
 */
router.get('/messages/:conversation_id', async (req, res) => {
    try {
        const { conversation_id } = req.params;
        const messages = await chatService.getMessagesByConversation(conversation_id);

        res.json({
            success: true,
            data: messages
        });
    } catch (error) {
        console.error('❌ [GET /messages/:conversation_id]', error.message);
        res.status(500).json({
            success: false,
            message: 'Lỗi lấy tin nhắn'
        });
    }
});

/**
 * PATCH /api/chatbot/conversations/:conversation_id
 * Cập nhật tiêu đề conversation
 * Body: {title}
 */
router.patch('/conversations/:conversation_id', async (req, res) => {
    try {
        const { conversation_id } = req.params;
        const { title } = req.body;

        if (!title) {
            return res.status(400).json({
                success: false,
                message: 'Thiếu title'
            });
        }

        await chatService.updateConversationTitle(conversation_id, title);

        res.json({ success: true });
    } catch (error) {
        console.error('❌ [PATCH /conversations/:conversation_id]', error.message);
        res.status(500).json({
            success: false,
            message: 'Lỗi cập nhật tiêu đề'
        });
    }
});

/**
 * DELETE /api/chatbot/conversations/:conversation_id
 * Xóa conversation
 * Body: {user_id}
 */
router.delete('/conversations/:conversation_id', async (req, res) => {
    try {
        const { conversation_id } = req.params;
        const { user_id } = req.body;

        if (!user_id) {
            return res.status(400).json({
                success: false,
                message: 'Thiếu user_id'
            });
        }

        const success = await chatService.deleteConversation(conversation_id, user_id);

        if (success) {
            res.json({ success: true });
        } else {
            res.status(404).json({
                success: false,
                message: 'Không tìm thấy hoặc không có quyền'
            });
        }
    } catch (error) {
        console.error('❌ [DELETE /conversations/:conversation_id]', error.message);
        res.status(500).json({
            success: false,
            message: 'Lỗi xóa hội thoại'
        });
    }
});

/**
 * ========================================
 * 👤 USER ENDPOINTS
 * ========================================
 */

/**
 * GET /api/chatbot/users/:user_id
 * Lấy thông tin user (cho Rasa restore slots)
 */
router.get('/users/:user_id', async (req, res) => {
    try {
        const { user_id } = req.params;
        const userData = await chatService.getUserInfo(user_id);

        if (userData) {
            res.json({
                success: true,
                data: userData
            });
        } else {
            res.json({
                success: true,
                data: null
            });
        }
    } catch (error) {
        console.error('❌ [GET /users/:user_id]', error.message);
        res.status(500).json({
            success: false,
            message: 'Lỗi lấy thông tin user'
        });
    }
});

/**
 * PUT /api/chatbot/users/:user_id/name
 * Cập nhật tên user (được gọi từ Rasa action)
 * Body: {ho_ten}
 */
router.put('/users/:user_id/name', async (req, res) => {
    try {
        const { user_id } = req.params;
        const { ho_ten } = req.body;

        if (!ho_ten) {
            return res.status(400).json({
                success: false,
                message: 'Thiếu ho_ten'
            });
        }

        await chatService.updateUserName(user_id, ho_ten);

        res.json({ success: true });
    } catch (error) {
        console.error('❌ [PUT /users/:user_id/name]', error.message);
        res.status(500).json({
            success: false,
            message: 'Lỗi cập nhật tên'
        });
    }
});

/**
 * ========================================
 * 🔧 ADMIN ENDPOINTS
 * ========================================
 */

/**
 * GET /api/chatbot/admin/chat-stats
 * Lấy thống kê chat DB
 */
router.get('/admin/chat-stats', async (req, res) => {
    try {
        const stats = await chatService.getDBStats();
        res.json({
            success: true,
            data: stats
        });
    } catch (error) {
        console.error('❌ [GET /admin/chat-stats]', error.message);
        res.status(500).json({
            success: false,
            message: 'Lỗi lấy thống kê'
        });
    }
});

/**
 * POST /api/chatbot/admin/cleanup-guests
 * Xóa khách vãng lai (manual trigger)
 */
router.post('/admin/cleanup-guests', async (req, res) => {
    try {
        const deleted = await chatService.cleanupGuestUsers();
        res.json({
            success: true,
            message: `Đã xóa ${deleted} khách vãng lai`
        });
    } catch (error) {
        console.error('❌ [POST /admin/cleanup-guests]', error.message);
        res.status(500).json({
            success: false,
            message: 'Lỗi dọn dẹp'
        });
    }
});

module.exports = router;