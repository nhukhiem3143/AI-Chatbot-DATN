// Nhãn tiếng Việt cho các cột đã biết. Cột lạ tự suy ra từ tên (snake_case -> chữ có dấu cách).
const LABELS: Record<string, string> = {
  // --- Các từ khóa vừa bổ sung ---
  diem_cuoi_lan_cuoi: "Điểm cuối lần cuối",
  diem_chu_lan_cuoi: "Điểm chữ lần cuối",
  so_lan_hoc: "Số lần học",
  nam_hoc: "Năm học",
  hoc_ky_thuc_hien: "Học kỳ thực hiện",
  so_tin_chi_dang_ky: "Số tín chỉ đăng ký",
  ma_lop_hp_goi_y: "Mã lớp HP gợi ý",
  hoc_ky_chuan: "Học kỳ chuẩn",
  nam_hoc_thuc_hien: "Năm học thực hiện",

  // --- Thông tin cá nhân & Tài khoản ---
  ma_sv: "Mã SV",
  ho_ten: "Họ tên",
  ngay_sinh: "Ngày sinh",
  gioi_tinh: "Giới tính",
  email: "Email",
  sdt: "SĐT",
  ma_ctdt: "Mã CTĐT",
  nam_nhap_hoc: "Năm nhập học",
  trang_thai: "Trạng thái",
  is_active: "Is active",
  last_login: "Last login",
  advisor_id: "Advisor id",
  ten_nganh: "Ngành",
  ten_he: "Hệ đào tạo",
  ten_chuyen_nganh: "Chuyên ngành",
  tong_tin_chi: "Tổng tín chỉ CTĐT",
  tong_hoc_ky: "Tổng học kỳ",
  tong_hoc_ky_yeu_cau: "Tổng học kỳ yêu cầu",
  tong_tin_chi_yeu_cau: "Tổng tín chỉ yêu cầu",
  tong_tin_chi_ctdt: "Tổng tín chỉ CTĐT",
  hoc_ky_hien_tai_uoc_tinh: "Học kỳ hiện tại ước tính",
  nam_hoc_hien_tai: "Năm học hiện tại",
  trang_thai_hoc: "Trạng thái học tập",

  // --- Kết quả học tập & GPA ---
  hoc_ky: "Học kỳ",
  gpa_hoc_ky: "GPA học kỳ",
  gpa_tich_luy: "GPA tích lũy",
  gpa_hien_tai: "GPA hiện tại",
  dieu_kien_tot_nghiep_gpa: "GPA tối thiểu tôt nghiệp",
  gpa_hoc_ky_gan_nhat: "GPA học kỳ gần nhất",
  tong_tin_chi_dat: "Tín chỉ đạt",
  tin_chi_da_dat: "Tín chỉ đạt",
  tin_chi_da_dang_ky: "Tín chỉ đã đăng ký",
  tin_chi_yeu_cau_tot_nghiep: "Tín chỉ yêu cầu TN",
  tin_chi_yeu_cau: "Tín chỉ yêu cầu",
  tin_chi_con_lai: "Tín chỉ còn lại",
  phan_tram_hoan_thanh: "% hoàn thành",
  xep_loai_hoc_luc: "Xếp loại học lực",
  trang_thai_tot_nghiep: "Trạng thái tốt nghiệp",
  muc_canh_bao: "Mức cảnh báo",
  khuyen_nghi: "Khuyến nghị",
  so_mon_truot_nhieu_lan: "Số môn trượt nhiều lần",
  tong_mon_no: "Tổng môn nợ",
  so_mon_no: "Số môn nợ",
  tong_tin_chi_dang_ky: "Tổng tín chỉ đăng ký",
  // --- Tốt nghiệp & Lộ trình ---
  so_ky_chuan: "Số kỳ chuẩn",
  so_ky_con_lai_min: "Số kỳ còn lại min",
  so_ky_con_lai_tb: "Số kỳ còn lại tb",
  nam_du_kien_tot_nghiep: "Năm dự kiến tốt nghiệp",

  // --- Môn học & Điểm chi tiết ---
  ma_mon: "Mã môn",
  ten_mon: "Tên môn",
  so_tin_chi: "Số TC",
  so_lan_truot: "Số lần trượt",
  diem_cuoi: "Điểm cuối",
  diem_so: "Điểm số",
  diem_thanh_phan: "Điểm thành phần",
  diem_thi: "Điểm thi",
  diem_chu: "Điểm chữ",
  diem_dat_cao_nhat: "Điểm đạt cao nhất",
  diem_thap_nhat: "Điểm thấp nhất",
  diem_trung_binh: "Điểm trung bình",
  danh_gia_mon: "Đánh giá môn",
  ly_do_no: "Lý do nợ",
  muc_do_uu_tien: "Mức độ ưu tiên",
  loai_mon: "Loại môn",
  so_lan_hoc_total: "Tổng số lần học",
  so_lan_da_hoc: "Số lần đã học",
  lan_hoc: "Lần học",

  // --- Lớp học phần, Lịch thi & Đăng ký ---
  ma_lop_hp: "Mã lớp HP",
  ten_lop_hp: "Lớp học phần",
  giang_vien: "Giảng viên",
  ngay_thi: "Ngày thi",
  gio_bat_dau: "Giờ bắt đầu",
  phong_thi: "Phòng thi",
  hinh_thuc_thi: "Hình thức thi",
  ngay_cap_nhat: "Cập nhật",
  ngay_dang_ky: "Ngày đăng ký",
  loai_dang_ky: "Loại đăng ký",
  ma_dang_ky: "Mã đăng ký",
  trang_thai_lop: "Trạng thái lớp",
  hoc_ky_goi_y: "Học kỳ gợi ý",
  tong_tc_mong_muon: "Tổng TC mong muốn",
  tc_toi_da_cho_phep: "TC tối đa cho phép",
  ly_do_goi_y: "Lý do gợi ý",
  muc_uu_tien: "Mức ưu tiên",

  // --- Thống kê chung ---
  tong_mon_da_hoc: "Tổng môn đã học",
  so_mon_dat: "Số môn đạt",
  so_mon_truot: "Số môn trượt",
  so_mon_dang_hoc: "Số môn đang học",
  diem_so_trung_binh: "Điểm TB",
  hoc_ky_gan_nhat: "HK gần nhất",
  nam_hoc_gan_nhat: "Năm học gần nhất",

  // --- Chương trình đào tạo & Học phí ---
  bat_buoc: "Bắt buộc",
  nhom_tu_chon: "Nhóm tự chọn",
  thu_tu_uu_tien: "Thứ tự ưu tiên",
  so_mon_phai_chon: "Số môn phải chọn",
  ghi_chu: "Ghi chú",
  da_thanh_toan: "Đã thanh toán",
  tong_tien: "Tổng tiền",
  con_no: "Còn nợ",
  han_chot: "Hạn chót",
  tinh_trang_dong_phi: "Tình trạng đóng phí",
};

export const labelOf = (key: string): string =>
  LABELS[key] ?? key.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

// Không bao giờ hiển thị các cột nhạy cảm nếu lỡ nằm trong sv.*
const SENSITIVE = /(pass|mat_khau|token|hash|secret)/i;
export const isHiddenKey = (key: string): boolean => SENSITIVE.test(key);

const MONEY = /(tien|phi|cong_no|con_no|so_du)/i;

export function formatValue(key: string, v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "Có" : "Không";
  if (typeof v === "object") return JSON.stringify(v);
  if (MONEY.test(key)) {
    const n = Number(v);
    if (Number.isFinite(n)) return n.toLocaleString("vi-VN");
  }
  if (typeof v === "string") {
    const d = v.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/);
    if (d) return `${d[3]}/${d[2]}/${d[1]}`;
    if (/^\d{2}:\d{2}(:\d{2})?$/.test(v)) return v.slice(0, 5);
  }
  return String(v);
}

// Backend trả số dạng chuỗi ("1.86") -> ép về number
export const num = (v: unknown): number => Number(v) || 0;

// API nhóm gom phần không đổi lên "common", mỗi dòng trong "items" chỉ giữ phần thay đổi.
// Ghép lại thành mảng dòng đầy đủ. Nếu là mảng thuần thì giữ nguyên.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const expandRows = (g: any): any[] =>
  Array.isArray(g)
    ? g
    : // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (g?.items || []).map((i: any) => ({ ...(g.common || {}), ...i }));
