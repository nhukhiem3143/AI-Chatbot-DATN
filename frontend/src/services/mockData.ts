import type {
  DashboardData,
  DailyStat,
  DocItem,
  ExamItem,
  GradeRow,
  StudentGrade,
  Ticket,
} from '../types'

/* =========================================================
 *  DỮ LIỆU MẪU – chỉ dùng để demo giao diện khi chưa có backend
 * ========================================================= */

export const semesterGrades: GradeRow[] = [
  { course: 'Cấu trúc dữ liệu và giải thuật', credits: 3, score: 8.5 },
  { course: 'Cơ sở dữ liệu', credits: 3, score: 7.8 },
  { course: 'Lập trình hướng đối tượng', credits: 3, score: 9.0 },
  { course: 'Mạng máy tính', credits: 3, score: 7.2 },
  { course: 'Toán rời rạc', credits: 2, score: 6.5 },
  { course: 'Tiếng Anh chuyên ngành', credits: 2, score: 8.0 },
]

export const upcomingExams: ExamItem[] = [
  { course: 'Cơ sở dữ liệu', date: '28/10/2026', time: '07:30', room: 'A2-301' },
  { course: 'Mạng máy tính', date: '30/10/2026', time: '13:30', room: 'B1-205' },
  { course: 'Toán rời rạc', date: '03/11/2026', time: '09:00', room: 'A1-102' },
]

export const gpaTrend = [
  { term: 'HK1', semester: 2.85, cumulative: 2.85 },
  { term: 'HK2', semester: 3.15, cumulative: 3.0 },
  { term: 'HK3', semester: 3.3, cumulative: 3.1 },
  { term: 'HK4', semester: 3.35, cumulative: 3.18 },
  { term: 'HK5', semester: 3.3, cumulative: 3.2 },
  { term: 'HK6', semester: 3.47, cumulative: 3.25 },
]

export const notices = [
  { id: 1, tone: 'amber', title: 'Hạn nộp học phí học kỳ này', time: 'Hôm nay', body: 'Vui lòng hoàn tất học phí trước hạn để không bị hạn chế đăng ký học phần.' },
  { id: 2, tone: 'blue', title: 'Lịch thi cuối kỳ đã được công bố', time: 'Hôm qua', body: 'Sinh viên kiểm tra phòng thi và giờ thi trong mục Lịch thi.' },
  { id: 3, tone: 'green', title: 'Mở đăng ký tín chỉ học kỳ tới', time: '3 ngày trước', body: 'Thời gian đăng ký sẽ được thông báo chi tiết theo từng khóa.' },
]

/* ---------- Dashboard admin ---------- */
function buildDaily(): DailyStat[] {
  const q = [980, 1040, 1120, 1010, 890, 760, 820, 1150, 1210, 1180, 1260, 1190, 1100, 1284]
  const rate = [0.82, 0.83, 0.84, 0.83, 0.85, 0.86, 0.85, 0.86, 0.87, 0.86, 0.88, 0.87, 0.88, 0.89]
  const ms = [920, 880, 860, 900, 840, 810, 830, 790, 770, 780, 740, 760, 720, 700]
  const out: DailyStat[] = []
  for (let i = 0; i < 14; i++) {
    const d = new Date()
    d.setDate(d.getDate() - (13 - i))
    const bot = Math.round(q[i] * rate[i])
    out.push({
      date: `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`,
      questions: q[i],
      botAnswered: bot,
      escalated: Math.round((q[i] - bot) * 0.45),
      avgMs: ms[i],
    })
  }
  return out
}

export const dashboardData: DashboardData = {
  daily: buildDaily(),
  topics: [
    { name: 'Điểm số', value: 32 },
    { name: 'Lịch thi', value: 21 },
    { name: 'Học phí', value: 17 },
    { name: 'Tuyển sinh', value: 14 },
    { name: 'Quy chế', value: 10 },
    { name: 'Khác', value: 6 },
  ],
  hours: [
    { label: '0-2h', value: 34 }, { label: '2-4h', value: 12 }, { label: '4-6h', value: 20 },
    { label: '6-8h', value: 96 }, { label: '8-10h', value: 210 }, { label: '10-12h', value: 260 },
    { label: '12-14h', value: 180 }, { label: '14-16h', value: 240 }, { label: '16-18h', value: 200 },
    { label: '18-20h', value: 150 }, { label: '20-22h', value: 120 }, { label: '22-24h', value: 64 },
  ],
  services: [
    { name: 'ai-service', status: 'ok', latency: 412, uptime: 99.98, note: 'Hoạt động tốt' },
    { name: 'intent-service', status: 'ok', latency: 96, uptime: 99.99, note: 'Hoạt động tốt' },
    { name: 'rag-service', status: 'warn', latency: 1180, uptime: 99.4, note: 'Độ trễ cao' },
    { name: 'data-service', status: 'ok', latency: 138, uptime: 99.95, note: 'Hoạt động tốt' },
  ],
  online: 142,
  helpfulRate: 92,
}

/* ---------- Tài liệu RAG ---------- */
export const docsData: DocItem[] = [
  { id: 'd1', name: 'Quy chế đào tạo.pdf', category: 'Học vụ', uploadedAt: '12/10/2026', status: 'indexed', size: '2.4 MB', chunks: 186 },
  { id: 'd2', name: 'Đề án tuyển sinh.pdf', category: 'Tuyển sinh', uploadedAt: '15/10/2026', status: 'processing', size: '5.1 MB', chunks: 0 },
  { id: 'd3', name: 'Thông báo học phí.docx', category: 'Tài chính', uploadedAt: '18/10/2026', status: 'error', size: '340 KB', chunks: 0 },
  { id: 'd4', name: 'Hướng dẫn đăng ký tín chỉ.pdf', category: 'Học vụ', uploadedAt: '05/10/2026', status: 'indexed', size: '1.1 MB', chunks: 74 },
  { id: 'd5', name: 'Quy định xét học bổng.docx', category: 'Tài chính', uploadedAt: '01/10/2026', status: 'indexed', size: '610 KB', chunks: 42 },
  { id: 'd6', name: 'Câu hỏi thường gặp tuyển sinh.pdf', category: 'Tuyển sinh', uploadedAt: '28/09/2026', status: 'indexed', size: '890 KB', chunks: 58 },
]

/* ---------- Quản lý điểm ---------- */
const names = [
  'Nguyễn Văn An', 'Trần Thị Bình', 'Lê Văn Cường', 'Phạm Thị Dung', 'Hoàng Văn Em', 'Vũ Thị Phương',
  'Đặng Văn Giang', 'Bùi Thị Hà', 'Ngô Văn Hải', 'Đỗ Thị Lan', 'Dương Văn Minh', 'Lý Thị Ngọc',
]
const scores = [8.5, 7.2, 5.8, 9.1, 3.5, 6.7, 7.9, 8.2, 4.6, 6.1, 7.4, 8.8]
const classes = ['K58-KMT', 'K58-KMT', 'K58-KMT', 'K58-CNTT', 'K58-CNTT', 'K58-CNTT']
const courses = ['Cơ sở dữ liệu', 'Cơ sở dữ liệu', 'Mạng máy tính', 'Mạng máy tính']

export const gradesData: StudentGrade[] = names.map((name, i) => ({
  id: `g${i + 1}`,
  studentId: `SV${String(1001 + i)}`,
  name,
  className: classes[i % classes.length],
  course: courses[i % courses.length],
  score: scores[i],
}))

/* ---------- Hộp thư cố vấn ---------- */
export const ticketsData: Ticket[] = [
  {
    id: 't1', student: 'Nguyễn Văn A', reason: 'Sinh viên yêu cầu', ago: '2 phút', status: 'new',
    messages: [
      { from: 'student', text: 'Em thấy điểm môn Cơ sở dữ liệu chưa được cập nhật, em phải làm sao ạ?' },
      { from: 'bot', text: 'Điểm thường được cập nhật sau khi giảng viên nộp bảng điểm. Mình đã ghi nhận câu hỏi của bạn.' },
      { from: 'student', text: 'Em muốn gặp cố vấn để hỏi trực tiếp.' },
    ],
    draft: 'Chào em, cô/thầy đã kiểm tra: bảng điểm môn Cơ sở dữ liệu đang chờ giảng viên xác nhận và sẽ được cập nhật trong vài ngày tới. Nếu sau thời gian đó vẫn chưa thấy, em nhắn lại để cô/thầy liên hệ phòng đào tạo nhé.',
    profile: { gpa: 3.25, credits: '72/130', debts: 'Không', warning: 'Không', gpaHistory: [2.85, 3.0, 3.1, 3.18, 3.2, 3.25] },
    note: '',
  },
  {
    id: 't2', student: 'Trần Thị B', reason: 'Bot không chắc', ago: '15 phút', status: 'new',
    messages: [
      { from: 'student', text: 'Em được bảo lưu kết quả học tập thì có phải đóng học phí trong thời gian bảo lưu không ạ?' },
      { from: 'bot', text: 'Mình chưa tìm thấy quy định rõ ràng cho trường hợp này nên chuyển cho cố vấn hỗ trợ bạn.' },
    ],
    draft: 'Chào em, trường hợp bảo lưu kết quả học tập sẽ áp dụng theo quy chế đào tạo hiện hành. Cô/thầy sẽ xác nhận lại với phòng đào tạo và phản hồi em trong ngày.',
    profile: { gpa: 2.9, credits: '54/130', debts: '1 môn', warning: 'Không', gpaHistory: [3.1, 3.0, 2.95, 2.9, 2.9] },
    note: '',
  },
  {
    id: 't3', student: 'Lê Văn C', reason: 'Cảnh báo học vụ', ago: '1 giờ', status: 'new',
    messages: [
      { from: 'bot', text: 'Hệ thống phát hiện GPA học kỳ vừa rồi thấp hơn ngưỡng cảnh báo. Đã tạo yêu cầu cho cố vấn.' },
    ],
    draft: 'Chào em, cô/thầy thấy kết quả học kỳ vừa rồi của em có sụt giảm. Em sắp xếp một buổi trao đổi với cô/thầy trong tuần này để cùng lên kế hoạch học tập nhé.',
    profile: { gpa: 1.85, credits: '38/130', debts: '3 môn', warning: 'Mức 1', gpaHistory: [2.4, 2.2, 2.0, 1.85] },
    note: '',
  },
  {
    id: 't4', student: 'Phạm Thị D', reason: 'Hỏi quy chế học lại', ago: '3 giờ', status: 'doing',
    messages: [
      { from: 'student', text: 'Em nợ một môn tự chọn, em có thể học lại ở học kỳ hè không?' },
      { from: 'advisor', text: 'Chào em, cô/thầy đang kiểm tra lịch mở lớp học kỳ hè và sẽ báo em sớm.' },
    ],
    draft: 'Chào em, học kỳ hè có mở lớp cho môn này. Em đăng ký trong thời gian quy định nhé.',
    profile: { gpa: 3.1, credits: '66/130', debts: '1 môn', warning: 'Không', gpaHistory: [3.0, 3.05, 3.1, 3.1] },
    note: 'Đã hẹn gặp trực tiếp thứ 5.',
  },
  {
    id: 't5', student: 'Hoàng Văn E', reason: 'Hỏi lịch thi', ago: 'Hôm qua', status: 'done',
    messages: [
      { from: 'student', text: 'Em cần xin đổi lịch thi vì trùng ca làm.' },
      { from: 'advisor', text: 'Cô/thầy đã chuyển đề nghị cho phòng đào tạo. Em chờ thông báo nhé.' },
    ],
    draft: '',
    profile: { gpa: 3.4, credits: '90/130', debts: 'Không', warning: 'Không', gpaHistory: [3.2, 3.3, 3.35, 3.4] },
    note: '',
  },
]
