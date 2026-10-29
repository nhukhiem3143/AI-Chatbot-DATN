// =====================================================
// test/example-usage.js
// Ví dụ cách sử dụng API từ chatbot
// =====================================================

const axios = require('axios');

const API_BASE = 'http://localhost:3000';

// =====================================================
// VÍ DỤ 1: Lấy toàn bộ thông tin sinh viên
// =====================================================
async function example1_GetFullInfo() {
    console.log('\n=== VÍ DỤ 1: Lấy toàn bộ thông tin ===');
    
    try {
        const response = await axios.get(`${API_BASE}/api/chatbot/student/HN231510604001/full`);
        
        const data = response.data.data;
        
        console.log('Tổng quan:', {
            ho_ten: data.overview.ho_ten,
            nam_hoc: data.overview.nam_hoc_hien_tai,
            gpa: data.overview.gpa_hien_tai,
            tin_chi_dat: data.overview.tin_chi_da_dat,
            so_mon_no: data.overview.so_mon_no
        });
        
        console.log('Số môn nợ:', data.debtCourses.length);
        console.log('Số môn có thể đăng ký:', data.availableCourses.length);
        
    } catch (error) {
        console.error('Lỗi:', error.response?.data || error.message);
    }
}

// =====================================================
// VÍ DỤ 2: Chatbot query với LLM prompt
// =====================================================
async function example2_ChatbotQuery() {
    console.log('\n=== VÍ DỤ 2: Chatbot Query ===');
    
    try {
        const response = await axios.post(`${API_BASE}/api/chatbot/query`, {
            ma_sv: 'HN231510604001',
            query: 'Tôi đang học năm mấy? Nợ môn nào?'
        });
        
        const data = response.data.data;
        
        // Tạo prompt cho LLM
        const llmPrompt = `
                    Bạn là trợ lý tư vấn học tập. Dựa vào dữ liệu sau, hãy trả lời câu hỏi của sinh viên.

                    THÔNG TIN SINH VIÊN:
                    - Họ tên: ${data.overview.ho_ten}
                    - Năm học: ${data.overview.nam_hoc_hien_tai}
                    - GPA: ${data.overview.gpa_hien_tai}
                    - Tín chỉ đã đạt: ${data.overview.tin_chi_da_dat}/${data.overview.tong_tin_chi_yeu_cau}
                    - Hoàn thành: ${data.overview.phan_tram_hoan_thanh}%

                    MÔN NỢ (${data.debtCourses.length} môn):
                    ${data.debtCourses.map(m => `- ${m.ten_mon} (${m.so_tin_chi} TC) - HK${m.hoc_ky_chuan}`).join('\n')}

                    CÂU HỎI: "${response.data.query}"

                    HÃY TRẢ LỜI NGẮN GỌN, THÂN THIỆN:
        `.trim();
        
        console.log('Prompt cho LLM:');
        console.log(llmPrompt);
        
        // Ở đây bạn sẽ gọi LLM API (Claude, GPT, ...)
        // const llmResponse = await callLLM(llmPrompt);
        
    } catch (error) {
        console.error('Lỗi:', error.response?.data || error.message);
    }
}

// =====================================================
// VÍ DỤ 3: Gợi ý môn học kỳ tiếp
// =====================================================
async function example3_SuggestCourses() {
    console.log('\n=== VÍ DỤ 3: Gợi ý môn học ===');
    
    try {
        const response = await axios.post(
            `${API_BASE}/api/chatbot/student/HN231510604001/suggest`,
            { so_tin_chi: 18 }
        );
        
        const { courses, totalCredits } = response.data.data;
        
        console.log(`Gợi ý ${courses.length} môn (Tổng ${totalCredits} TC):`);
        courses.forEach(c => {
            console.log(`  - ${c.ten_mon} (${c.so_tin_chi} TC) - HK${c.hoc_ky_chuan}`);
        });
        
    } catch (error) {
        console.error('Lỗi:', error.response?.data || error.message);
    }
}

// =====================================================
// VÍ DỤ 4: Xử lý câu hỏi phức tạp
// =====================================================
async function example4_ComplexQuery() {
    console.log('\n=== VÍ DỤ 4: Câu hỏi phức tạp ===');
    
    const userQuery = "Tôi có thể tốt nghiệp vào học kỳ nào nếu học 18 TC mỗi kỳ?";
    
    try {
        // Lấy thông tin tổng quan
        const overview = await axios.get(`${API_BASE}/api/chatbot/student/HN231510604001/overview`);
        const gpa = await axios.get(`${API_BASE}/api/chatbot/student/HN231510604001/gpa`);
        
        const data = overview.data.data;
        const gpaData = gpa.data.data;
        
        // Tính toán
        const tinChiConLai = gpaData.tin_chi_yeu_cau_tot_nghiep - gpaData.tong_tin_chi_dat;
        const soKyConLai = Math.ceil(tinChiConLai / 18);
        
        console.log('Phân tích:');
        console.log(`  - Tín chỉ còn lại: ${tinChiConLai}`);
        console.log(`  - Số học kỳ cần: ${soKyConLai}`);
        console.log(`  - Dự kiến tốt nghiệp: Học kỳ ${data.nam_hoc_hien_tai * 2 + soKyConLai}`);
        
        // Tạo câu trả lời cho LLM
        const answer = `
Dựa vào tiến độ hiện tại:
- Bạn đã hoàn thành ${gpaData.tong_tin_chi_dat}/${gpaData.tin_chi_yeu_cau_tot_nghiep} TC
- Còn lại ${tinChiConLai} TC
- Nếu học 18 TC/kỳ → Cần ${soKyConLai} học kỳ nữa
- Dự kiến tốt nghiệp: Khoảng năm ${Math.floor(data.nam_hoc_hien_tai + soKyConLai/2)} + 1

Lưu ý: GPA hiện tại là ${gpaData.gpa_tich_luy}, cần duy trì trên ${gpaData.dieu_kien_tot_nghiep_gpa} để đủ điều kiện tốt nghiệp.
        `.trim();
        
        console.log('\nCâu trả lời:');
        console.log(answer);
        
    } catch (error) {
        console.error('Lỗi:', error.response?.data || error.message);
    }
}

// =====================================================
// CHẠY TẤT CẢ VÍ DỤ
// =====================================================
async function runAll() {
    console.log('=========================================');
    console.log('  VÍ DỤ SỬ DỤNG API CHATBOT');
    console.log('=========================================');
    
    await example1_GetFullInfo();
    await example2_ChatbotQuery();
    await example3_SuggestCourses();
    await example4_ComplexQuery();
    
    console.log('\n=========================================');
    console.log('  HOÀN THÀNH TẤT CẢ VÍ DỤ');
    console.log('=========================================');
}

// Chạy
runAll().catch(console.error);
