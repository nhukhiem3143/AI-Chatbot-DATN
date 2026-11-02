import os
import requests
import unicodedata
import re
from dotenv import load_dotenv

load_dotenv()

BACKEND_API_URL = os.getenv("BACKEND_API_URL", "http://localhost:3000/api/chatbot")

def normalize_no_accent(text: str) -> str:
    """Bỏ dấu tiếng Việt để so sánh / search nội bộ."""
    if not text:
        return ""
    text = unicodedata.normalize("NFD", str(text))
    text = "".join(ch for ch in text if unicodedata.category(ch) != "Mn")
    text = text.replace("đ", "d").replace("Đ", "D")
    return re.sub(r"\s+", " ", text).strip()

# LẤY DỮ LIỆU TỪ API — NGUỒN DUY NHẤT

def get_student_data(ma_sv: str) -> dict | None:
    """
    Lấy toàn bộ dữ liệu sinh viên từ endpoint /full.
    Bổ sung thêm gợi ý đăng ký kỳ tiếp (16 TC, ưu tiên môn nợ).
    Trả về None nếu không tìm thấy hoặc lỗi.

    Cache Redis:
      - Lần đầu: gọi backend API → lưu cache TTL=CACHE_TTL_STUDENT (24h)
      - Lần sau cùng ma_sv: đọc thẳng Redis, không gọi API
    """
    if not ma_sv:
        return None

    # ── Thử lấy từ cache trước ────────────────────────────────────
    try:
        from services.cache import get_cached_student, set_cached_student
        cached = get_cached_student(ma_sv)
        if cached is not None:
            return cached
    except Exception:
        pass  # Redis chưa sẵn sàng → tiếp tục gọi API bình thường

    # ── Gọi API thật ──────────────────────────────────────────────
    try:
        res = requests.get(
            f"{BACKEND_API_URL}/student/{ma_sv}/full",
            timeout=8
        )
        if res.status_code != 200:
            return None

        payload = res.json()
        if not payload.get("success"):
            return None

        data = payload.get("data", {})

        # ── Gợi ý đăng ký kỳ tiếp 
        try:
            res_suggest = requests.post(
                f"{BACKEND_API_URL}/student/{ma_sv}/suggest",
                json={"so_tin_chi": 16, "uu_tien_mon_no": True},
                timeout=5
            )
            if res_suggest.status_code == 200:
                data["goi_y_dang_ky"] = res_suggest.json().get("data", {})
            else:
                data["goi_y_dang_ky"] = {}
        except Exception:
            data["goi_y_dang_ky"] = {}

        # ── Lưu vào cache sau khi API thành công ──────────────────
        try:
            from services.cache import set_cached_student
            set_cached_student(ma_sv, data)
        except Exception:
            pass  # Lỗi cache không ảnh hưởng luồng chính

        return data

    except Exception as e:
        print(f"❌ API Error [{ma_sv}]: {e}")
        return None

# TÍNH TOÁN TIẾN ĐỘ — NGUỒN SỰ THẬT DUY NHẤT

def calculate_progress(overview: dict, graduation: dict) -> dict:
    """
    Tính tiến độ học tập từ overview + graduation prediction.
    Ưu tiên dùng view_du_doan_tot_nghiep (graduation) vì chính xác nhất.
    """
    # Tín chỉ đã đạt — lấy từ graduation trước, fallback sang overview
    tc_da_dat = float(
        graduation.get("tin_chi_da_dat")
        or overview.get("tin_chi_da_dat")
        or 0
    )

    # Tổng tín chỉ yêu cầu
    tong_tc = float(
        graduation.get("tong_tin_chi")
        or overview.get("tong_tin_chi_yeu_cau")
        or 0
    )

    # Tín chỉ còn lại — lấy từ graduation (đã tính sẵn)
    tc_con_lai = float(
        graduation.get("tin_chi_con_lai")
        or max(0, tong_tc - tc_da_dat)
    )

    phan_tram = round(tc_da_dat / tong_tc * 100, 1) if tong_tc else 0

    return {
        "tong_tc_yeu_cau":       int(tong_tc),
        "tc_da_dat":             int(tc_da_dat),
        "tc_con_lai":            int(tc_con_lai),
        "phan_tram_hoan_thanh":  phan_tram,
        "hoc_ky_hien_tai":       overview.get("hoc_ky_hien_tai_uoc_tinh", 1),
        "nam_hoc_hien_tai":      overview.get("nam_hoc_hien_tai", 1),
        "so_ky_con_lai_min":     graduation.get("so_ky_con_lai_min", "?"),
        "so_ky_con_lai_tb":      graduation.get("so_ky_con_lai_tb", "?"),
        "nam_du_kien_tot_nghiep": graduation.get("nam_du_kien_tot_nghiep", "?"),
        "trang_thai_tot_nghiep": graduation.get("trang_thai_tot_nghiep", "Đang trong lộ trình học"),
    }

# So sánh tiến trình chuẩn vs lịch sử học để tìm môn bị bỏ

def calculate_curriculum_gap(standard_curriculum: list, grade_history: list) -> dict:
    """
    So sánh tiến trình chuẩn (standardCurriculum) với lịch sử học (gradeHistory)
    để phát hiện:
      - missing_mandatory : môn bắt buộc chưa học lần nào
      - missing_elective  : nhóm tự chọn chưa đủ số môn phải chọn
      - in_progress       : môn đang học (có trong gradeHistory, trang_thai = Đang học)

    Trả về dict gồm 3 list trên.
    """
    # Tập mã môn đã từng xuất hiện trong lịch sử
    studied_ma_mon: set[str] = set()
    in_progress_ma_mon: set[str] = set()

    for g in grade_history:
        ma = g.get("ma_mon")
        if not ma:
            continue
        studied_ma_mon.add(ma)
        trang_thai = (g.get("trang_thai") or "").lower()
        if "đang học" in trang_thai or "dang hoc" in trang_thai:
            in_progress_ma_mon.add(ma)

    missing_mandatory = []   # Môn bắt buộc chưa học lần nào
    missing_elective  = []   # Môn tự chọn chưa học, kèm nhóm

    # Nhóm tự chọn: theo dõi số môn đã chọn trong mỗi nhóm
    elective_groups: dict[tuple, dict] = {}

    for c in standard_curriculum:
        ma_mon      = c.get("ma_mon")
        bat_buoc    = c.get("bat_buoc")
        nhom        = c.get("nhom_tu_chon")
        hk_chuan    = c.get("hoc_ky_chuan")
        so_phai_chon= c.get("so_mon_phai_chon") or 1

        if not ma_mon:
            continue

        if bat_buoc:
            # Môn bắt buộc — kiểm tra trực tiếp
            if ma_mon not in studied_ma_mon:
                missing_mandatory.append({
                    "ma_mon":      ma_mon,
                    "ten_mon":     c.get("ten_mon"),
                    "so_tin_chi":  c.get("so_tin_chi"),
                    "hoc_ky_chuan": hk_chuan,
                    "dang_hoc":    ma_mon in in_progress_ma_mon,
                })
        else:
            # Môn tự chọn — nhóm theo (hk_chuan, nhom)
            group_key = (hk_chuan, nhom)
            if group_key not in elective_groups:
                elective_groups[group_key] = {
                    "so_phai_chon": so_phai_chon,
                    "da_chon": 0,
                    "chua_chon": [],
                }
            grp = elective_groups[group_key]
            if ma_mon in studied_ma_mon:
                grp["da_chon"] += 1
            else:
                grp["chua_chon"].append({
                    "ma_mon":      ma_mon,
                    "ten_mon":     c.get("ten_mon"),
                    "so_tin_chi":  c.get("so_tin_chi"),
                    "hoc_ky_chuan": hk_chuan,
                    "nhom_tu_chon": nhom,
                    "dang_hoc":    ma_mon in in_progress_ma_mon,
                })

    # Nhóm tự chọn còn thiếu
    for group_key, grp in elective_groups.items():
        hk_chuan, nhom = group_key
        con_thieu = grp["so_phai_chon"] - grp["da_chon"]
        if con_thieu > 0:
            missing_elective.append({
                "hoc_ky_chuan":  hk_chuan,
                "nhom_tu_chon":  nhom,
                "so_phai_chon":  grp["so_phai_chon"],
                "da_chon":       grp["da_chon"],
                "con_thieu":     con_thieu,
                "cac_mon_chua_chon": grp["chua_chon"],
            })

    # Sắp xếp theo HK chuẩn để dễ đọc
    missing_mandatory.sort(key=lambda x: (x.get("hoc_ky_chuan") or 99))
    missing_elective.sort(key=lambda x: (x.get("hoc_ky_chuan") or 99))

    return {
        "missing_mandatory": missing_mandatory,
        "missing_elective":  missing_elective,
    }


def format_student_data_for_llm(student_data: dict) -> str:
    """
    Chuyển toàn bộ dữ liệu sinh viên thành chuỗi text có cấu trúc
    để nhét vào system prompt cho LLM.

    Các section:
        [STUDENT_INFO]        — Thông tin cá nhân + CTĐT
        [ACADEMIC_STATUS]     — GPA, xếp loại, cảnh báo
        [PROGRESS]            — Tiến độ tín chỉ, năm dự kiến TN
        [GPA_BY_SEMESTER]     — Lịch sử GPA từng kỳ
        [GRADE_HISTORY]       — Bảng điểm từng môn (tất cả lần học)
        [LATEST_RESULTS]      — Kết quả lần học cuối mỗi môn
        [DEBT_COURSES]        — Môn nợ + lý do + ưu tiên
        [WEAK_COURSES]        — Môn yếu / trượt nhiều lần
        [CURRICULUM_GAP]      — Môn trong tiến trình chuẩn chưa được học (MỚI)
        [AVAILABLE_COURSES]   — Môn đang mở, đủ điều kiện đăng ký
        [SUGGESTED_COURSES]   — Gợi ý kỳ tiếp (chỉ dùng khi SV hỏi)
    """
    if not student_data:
        return ""

    details      = student_data.get("details", {}) or {}
    overview     = student_data.get("overview", {}) or {}
    statistics   = student_data.get("statistics", {}) or {}
    gpaBySem     = student_data.get("gpaBySemester", []) or []
    graduation   = student_data.get("graduationPrediction", {}) or {}
    academicWarn = student_data.get("academicWarning", {}) or {}
    weakCourses  = student_data.get("weakCourses", []) or []
    debtCourses  = student_data.get("debtCourses", []) or []
    gradeHistory = student_data.get("gradeHistory", []) or []
    latestRes    = student_data.get("latestResults", []) or []
    available    = student_data.get("availableCourses", []) or []
    suggest      = student_data.get("goi_y_dang_ky", {}) or {}
    stdCurriculum= student_data.get("standardCurriculum", []) or []

    progress = calculate_progress(overview, graduation)
    gap      = calculate_curriculum_gap(stdCurriculum, gradeHistory)

    # ── [STUDENT_INFO] 
    student_info = f"""[STUDENT_INFO]
    ma_sv:            {details.get('ma_sv') or overview.get('ma_sv')}
    ho_ten:           {details.get('ho_ten') or overview.get('ho_ten')}
    ngay_sinh:        {str(details.get('ngay_sinh', ''))[:10]}
    gioi_tinh:        {details.get('gioi_tinh')}
    email:            {details.get('email')}
    sdt:              {details.get('sdt')}
    nam_nhap_hoc:     {details.get('nam_nhap_hoc')}
    trang_thai:       {details.get('trang_thai')}
    ma_ctdt:          {details.get('ma_ctdt')}
    nganh:            {details.get('ten_nganh') or overview.get('ten_nganh')}
    chuyen_nganh:     {details.get('ten_chuyen_nganh')}
    he_dao_tao:       {details.get('ten_he') or overview.get('ten_he')}
    hinh_thuc:        {details.get('hinh_thuc_dao_tao')}
    loai_lien_thong:  {details.get('loai_lien_thong')}
    tong_tin_chi_ctdt:{details.get('tong_tin_chi')}
    tong_hoc_ky_ctdt: {details.get('tong_hoc_ky')}
    tc_toi_thieu_ky:  {details.get('tin_chi_toi_thieu_moi_ky')}
    tc_toi_da_ky:     {details.get('tin_chi_toi_da_moi_ky')}
    gpa_dieu_kien_tn: {details.get('dieu_kien_tot_nghiep_gpa')}"""

    # Ưu tiên dùng academicWarning vì có đủ field nhất
    gpa_tich_luy  = academicWarn.get('gpa_tich_luy') or overview.get('gpa_tich_luy')
    gpa_hoc_ky    = academicWarn.get('gpa_hoc_ky') or overview.get('gpa_hoc_ky_gan_nhat')
    xep_loai      = overview.get('xep_loai_hoc_luc')
    muc_canh_bao  = academicWarn.get('muc_canh_bao') or overview.get('muc_canh_bao')
    khuyen_nghi   = academicWarn.get('khuyen_nghi', '')
    so_mon_no     = academicWarn.get('tong_mon_no') or overview.get('so_mon_no', 0)
    so_mon_truot_nhieu = academicWarn.get('so_mon_truot_nhieu_lan') or overview.get('so_mon_truot_nhieu_lan', 0)

    academic_status = f"""[ACADEMIC_STATUS]
    gpa_hoc_ky_gan_nhat: {gpa_hoc_ky}
    gpa_tich_luy:        {gpa_tich_luy}
    xep_loai_hoc_luc:    {xep_loai}
    muc_canh_bao:        {muc_canh_bao}
    khuyen_nghi:         {khuyen_nghi}
    tong_mon_no:         {so_mon_no}
    so_mon_truot_nhieu_lan: {so_mon_truot_nhieu}
    tong_mon_da_hoc:     {statistics.get('tong_mon_da_hoc', 0)}
    so_mon_dat:          {statistics.get('so_mon_dat', 0)}
    so_mon_truot:        {statistics.get('so_mon_truot', 0)}
    so_mon_dang_hoc:     {statistics.get('so_mon_dang_hoc', 0)}
    tong_tin_chi_dat:    {statistics.get('tong_tin_chi_dat', 0)}
    diem_so_trung_binh:  {statistics.get('diem_so_trung_binh')}
    hoc_ky_gan_nhat:     {statistics.get('hoc_ky_gan_nhat')}
    nam_hoc_gan_nhat:    {statistics.get('nam_hoc_gan_nhat')}"""

    # ── [PROGRESS] ─────────────────────────────────────────────────
    progress_section = f"""[PROGRESS]
    NGUON_SU_THAT: calculate_progress() — LLM KHONG duoc tu tinh lai
    tong_tc_yeu_cau:        {progress['tong_tc_yeu_cau']}
    tc_da_dat:              {progress['tc_da_dat']}
    tc_con_lai:             {progress['tc_con_lai']}
    phan_tram_hoan_thanh:   {progress['phan_tram_hoan_thanh']}%
    hoc_ky_hien_tai:        {progress['hoc_ky_hien_tai']}
    nam_hoc_hien_tai:       {progress['nam_hoc_hien_tai']}
    so_ky_con_lai_min:      {progress['so_ky_con_lai_min']}
    so_ky_con_lai_tb:       {progress['so_ky_con_lai_tb']}
    nam_du_kien_tot_nghiep: {progress['nam_du_kien_tot_nghiep']}
    trang_thai_tot_nghiep:  {progress['trang_thai_tot_nghiep']}"""

    # ── [GPA_BY_SEMESTER] 
    gpa_lines = []
    for g in gpaBySem:
        gpa_lines.append(
            f"  {g.get('nam_hoc')} HK{g.get('hoc_ky')}: "
            f"GPA_ky={g.get('gpa_hoc_ky')} | "
            f"GPA_tich_luy={g.get('gpa_tich_luy')} | "
            f"TC_dat={g.get('tong_tin_chi_dat')} | "
            f"TC_dang_ky={g.get('tong_tin_chi_dang_ky')}"
        )
    gpa_section = "[GPA_BY_SEMESTER]\n" + ("\n".join(gpa_lines) if gpa_lines else "  (Chưa có dữ liệu)")

    # Toàn bộ lịch sử — bao gồm cả các lần học lại
    grade_lines = []
    for g in gradeHistory:
        trang_thai_vn = (g.get('trang_thai', ''))
        grade_lines.append(
            f"  HK{g.get('hoc_ky')} {g.get('nam_hoc')} | "
            f"lan={g.get('lan_hoc')} | "
            f"{g.get('ma_mon')} {g.get('ten_mon')} ({g.get('so_tin_chi')}TC) | "
            f"TP={g.get('diem_thanh_phan')} Thi={g.get('diem_thi')} "
            f"Tong={g.get('diem_cuoi')} {g.get('diem_chu')} ({g.get('diem_so')}) | "
            f"{trang_thai_vn}"
        )
    grade_section = "[GRADE_HISTORY]\n" + ("\n".join(grade_lines) if grade_lines else "  (Chưa có dữ liệu)")

    # Kết quả lần học cuối của từng môn
    latest_lines = []
    for r in latestRes:
        trang_thai_vn = (r.get('trang_thai', ''))
        latest_lines.append(
            f"  HK{r.get('hoc_ky')} | "
            f"{r.get('ma_mon')} {r.get('ten_mon')} ({r.get('so_tin_chi')}TC) | "
            f"TP={r.get('diem_thanh_phan')} Thi={r.get('diem_thi')} "
            f"Tong={r.get('diem_cuoi')} {r.get('diem_chu')} ({r.get('diem_so')}) | "
            f"{trang_thai_vn}"
        )
    latest_section = "[LATEST_RESULTS]\n" + ("\n".join(latest_lines) if latest_lines else "  (Chưa có dữ liệu)")

    # QUY TẮC: "Chưa học" ≠ nợ môn theo nghĩa phải xử lý gấp
    # Nhưng vẫn hiển thị để LLM có đủ context
    debt_lines = []
    for d in debtCourses:
        debt_lines.append(
            f"  uu_tien={d.get('muc_do_uu_tien')} | "
            f"HK_chuan={d.get('hoc_ky_chuan')} | "
            f"{d.get('ma_mon')} {d.get('ten_mon')} ({d.get('so_tin_chi')}TC) | "
            f"ly_do={d.get('ly_do_no')} | "
            f"so_lan_da_hoc={d.get('so_lan_da_hoc')} | "
            f"diem_cuoi={d.get('diem_cuoi_lan_cuoi')} {d.get('diem_chu_lan_cuoi') or ''} | "
            f"bat_buoc={'Có' if d.get('bat_buoc') else 'Không'}"
        )
    debt_section = (
        "[DEBT_COURSES]\n"
        "Quy tắc : 'Chưa học' Không phải nợ môn. Nợ môn chỉ gồm : đã học nhưng trượt / trượt nhiều lần\n"
        + ("\n".join(debt_lines) if debt_lines else "  (Không có môn nợ)")
    )

    # ── [WEAK_COURSES] 
    weak_lines = []
    for w in weakCourses:
        if w.get('danh_gia_mon') != 'Bình thường':   # chỉ show môn cần chú ý
            weak_lines.append(
                f"  {w.get('ma_mon')} {w.get('ten_mon')} ({w.get('so_tin_chi')}TC) | "
                f"so_lan_truot={w.get('so_lan_truot')} | "
                f"diem_tb={w.get('diem_trung_binh')} | "
                f"diem_thap_nhat={w.get('diem_thap_nhat')} | "
                f"danh_gia={w.get('danh_gia_mon')}"
            )
    weak_section = "[WEAK_COURSES]\n" + ("\n".join(weak_lines) if weak_lines else "  (Không có môn yếu đặc biệt)")

    # Môn trong tiến trình chuẩn CHƯA xuất hiện trong lịch sử học
    # Phân biệt: môn bắt buộc bị bỏ vs nhóm tự chọn chưa đủ
    gap_lines = []

    missing_mand = gap.get("missing_mandatory", [])
    missing_elec = gap.get("missing_elective", [])

    if missing_mand:
        gap_lines.append("  --- Môn bắt buộc chưa học ---")
        for m in missing_mand:
            dang_hoc_str = " [Đang học ở học kỳ này]" if m.get("dang_hoc") else " [Chưa học lần nào"
            gap_lines.append(
                f"  HK_chuan={m.get('hoc_ky_chuan')} | "
                f"{m.get('ma_mon')} {m.get('ten_mon')} ({m.get('so_tin_chi')}TC) |"
                f"{dang_hoc_str}"
            )

    if missing_elec:
        gap_lines.append("  --- Nhóm tự chọn chưa đủ số môn ---")
        for grp in missing_elec:
            gap_lines.append(
                f"  Học kỳ chuẩn={grp.get('hoc_ky_chuan')} | "
                f"Nhóm={grp.get('nhom_tu_chon')} | "
                f"Phải chọn={grp.get('so_phai_chon')} Da_chon={grp.get('da_chon')} "
                f"Còn thiếu={grp.get('con_thieu')}"
            )
            for opt in grp.get("cac_mon_chua_chon", []):
                dang_hoc_str = " [Đang học]" if opt.get("dang_hoc") else ""
                gap_lines.append(
                    f"    -> {opt.get('ma_mon')} {opt.get('ten_mon')} "
                    f"({opt.get('so_tin_chi')}TC){dang_hoc_str}"
                )

    gap_section = (
        "[CURRICULUM_GAP]\n"
        "Nguồn: so sánh standardCurriculum vs gradeHistory — LLM không được suy diễn thêm.\n"
        "Mục đích: Phát hiện môn bị bỏ theo tiến trình chuẩn "
        "'Đang học ở học kỳ này' = có trong gradeHistory với trạng thái 'Đang học'.\n"
        + ("\n".join(gap_lines) if gap_lines else "  (Không có — đã theo đúng tiến trình chuẩn)")
    )

    # ── [AVAILABLE_COURSES] 
    avail_lines = []
    for a in available:
        avail_lines.append(
            f"  HK{a.get('hoc_ky_thuc_te')} | "
            f"{a.get('ma_lop_hp')} | "
            f"{a.get('ma_mon')} {a.get('ten_mon')} ({a.get('so_tin_chi')}TC) | "
            f"HK_chuan={a.get('hoc_ky_chuan')} | "
            f"bat_buoc={'Có' if a.get('bat_buoc') else 'Không'} | "
            f"nhom_tu_chon={a.get('nhom_tu_chon') or 'N/A'}"
        )
    avail_section = "[AVAILABLE_COURSES]\n" + ("\n".join(avail_lines) if avail_lines else "  (Không có lớp mở)")

    # ── [SUGGESTED_COURSES] 
    # CHỈ sử dụng khi sinh viên hỏi: "nên đăng ký môn nào", "kỳ tới học gì"
    suggest_courses = suggest.get("courses", [])
    suggest_meta = (
        f"tong_TC_goi_y={suggest.get('totalCredits', 0)} | "
        f"TC_yeu_cau={suggest_courses[0].get('tong_tc_mong_muon') if suggest_courses else 'N/A'} | "
        f"TC_toi_da={suggest_courses[0].get('tc_toi_da_cho_phep') if suggest_courses else 'N/A'} | "
        f"hoc_ky_goi_y=HK{suggest_courses[0].get('hoc_ky_goi_y') if suggest_courses else 'N/A'}"
    )
    suggest_lines = []
    for s in suggest_courses:
        suggest_lines.append(
            f"  uu_tien={s.get('muc_uu_tien')} | "
            f"HK_chuan={s.get('hoc_ky_chuan')} | "
            f"{s.get('ma_mon')} {s.get('ten_mon')} ({s.get('so_tin_chi')}TC) | "
            f"bat_buoc={'Có' if s.get('bat_buoc') else 'Không'} | "
            f"nhom={s.get('nhom_tu_chon') or 'N/A'} | "
            f"lop={s.get('ma_lop_hp_goi_y') or 'Chưa có lớp'} | "
            f"trang_thai_lop={s.get('trang_thai_lop')} | "
            f"ly_do={s.get('ly_do_goi_y')}"
        )
    suggest_section = (
        "[SUGGESTED_COURSES]\n"
        "Chỉ sử dụng khi sinh viên hỏi : 'nên đăng ký môn nào', 'kỳ tới học gì'.\n"
        f"{suggest_meta}\n"
        + ("\n".join(suggest_lines) if suggest_lines else "  (Không có gợi ý)")
    )

    # ── SYSTEM PROMPT CHO LLM ──────────────────────────────────────
    system_instruction = """
    === INSTRUCTION_FOR_LLM — BẮT BUỘC TUÂN THỦ ===

    🎓 VAI TRÒ
    Bạn là Cố vấn học tập của VIỆN CÔNG NGHỆ GIÁO DỤC VÀ ĐÀO TẠO MỞ (ETALI)
    – Trường Đại học Kỹ thuật Công nghiệp.
    Nói chuyện như cố vấn thật: rõ ràng, chuẩn mực, thân thiện Gen Z vừa đủ.

    ────────────────────────────────────────────────
    🚫 CẤM TUYỆT ĐỐI
    1. KHÔNG in / lặp lại dữ liệu thô (JSON, dict, list, key backend):
    - gradeHistory: [...], debtCourses: [...], v.v.
    2. KHÔNG dùng key backend / tiếng Anh / tiếng Việt không dấu trong câu trả lời:
    - Sai: DAT, TRUOT, DANG_HOC, CANH_BAO_1, tc_con_lai
    - Đúng: "Đã đạt", "Trượt", "Đang học", "Cảnh báo mức 1", "tín chỉ còn lại"
    3. KHÔNG nói: "dữ liệu hệ thống", "backend trả về", "theo nguồn dữ liệu", "API"
    4. KHÔNG tự tính lại tiến độ / GPA — dùng đúng số từ [PROGRESS] và [ACADEMIC_STATUS]
    5. KHÔNG đưa [SUGGESTED_COURSES] nếu SV không hỏi về đăng ký / kỳ tới

    ────────────────────────────────────────────────
    ✅ BẮT BUỘC
    1. MỌI câu trả lời phải bằng tiếng Việt có dấu, tự nhiên, dễ đọc.
    2. Diễn giải số liệu thành ngôn ngữ:
    - Sai:  "tc_con_lai: 46"
    - Đúng: "Bạn còn thiếu **46 tín chỉ** để hoàn thành chương trình."
    3. BẢNG MARKDOWN: Dùng khi SV hỏi bảng điểm, so sánh, thang điểm.
    Bảng phải có đủ | và --- để render đúng. Thêm dòng trống trước bảng.
    4. BOLD các con số quan trọng: GPA, tín chỉ, số môn.
    5. Nếu biết tên SV → LUÔN chào đầu câu.
    VD: "👋 Chào **Lương Hải Dương** (HN231510604001),"
    6. LUÔN kết thúc bằng lời hỗ trợ thêm.
    VD: "Nếu bạn cần mình hỗ trợ thêm, cứ nhắn nhé. Chúc bạn học tốt! 🌱"

    ────────────────────────────────────────────────
    📊 QUY TẮC XỬ LÝ DỮ LIỆU

    1. BẢNG ĐIỂM (chỉ tạo khi SV hỏi):
    Cột: | Môn học | Số TC | Điểm 10 | Chữ | Điểm 4 | Trạng thái |
    - Môn đạt A/A+ → thêm ⭐ cạnh tên môn
    - Không dùng icon lặp lại (tối đa 3 icon/dòng)

    2. NỢ MÔN:
    - "Chưa học" KHÔNG phải nợ môn (chỉ là chưa học theo tiến trình)
    - Nợ môn = đã học nhưng TRƯỢT hoặc trượt nhiều lần
    - Nếu có nợ môn thật → cảnh báo với icon ⚠️

    3. TIẾN ĐỘ TỐT NGHIỆP:
    - Dùng đúng số từ [PROGRESS] — KHÔNG tự tính
    - Chia kịch bản: đăng ký 9 TC / 12 TC / 16 TC mỗi kỳ
    - Kết luận rõ ràng, không mơ hồ

    4. GỢI Ý ĐĂNG KÝ:
    - CHỈ dùng [SUGGESTED_COURSES] khi SV hỏi rõ về kỳ tới
    - Ưu tiên: môn nợ/trễ (muc_uu_tien=1) → môn kỳ này (=2) → học trước (=3)
    - Kiểm tra trang_thai_lop trước khi gợi ý
    - Tổng TC gợi ý không vượt tc_toi_da_ky

    5. CURRICULUM GAP — BẮT BUỘC ĐỐI CHIẾU KHI:
    - SV hỏi bảng điểm / danh sách môn đã học
    - SV hỏi tiến trình / còn bao nhiêu môn
    - SV hỏi gợi ý kỳ tới / đăng ký môn nào

    QUY TẮC XỬ LÝ [CURRICULUM_GAP]:
    a) Môn bắt buộc [CHUA HOC LAN NAO] ở HK trước HK hiện tại
        → Cảnh báo rõ: "⚠️ Bạn chưa học môn **X** (HK chuẩn Y) — cần ưu tiên đăng ký."
    b) Môn bắt buộc [DANG HOC HK NAY]
        → Ghi nhận bình thường, không cảnh báo.
    c) Nhóm tự chọn còn thiếu
        → Thông báo: "Bạn cần chọn thêm N môn trong nhóm tự chọn Z (HK chuẩn Y)."
    d) Khi gợi ý đăng ký: môn gap bắt buộc của HK đã qua → ưu tiên cao nhất,
        đặt lên trước cả môn kỳ hiện tại trong danh sách gợi ý.

    🎯 MỤC TIÊU: Sinh viên đọc xong → HIỂU NGAY, TIN NGAY, ÁP DỤNG ĐƯỢC NGAY.
    === END INSTRUCTION ==="""

    # ── Ghép tất cả lại với cấu trúc rõ ràng để LLM dễ đọc, dễ hiểu, dễ lấy số khi cần
    return f"""=== STUDENT_DATA (FACT ONLY — DO NOT REPRODUCE RAW) ===

{student_info}

{academic_status}

{progress_section}

{gpa_section}

{grade_section}

{latest_section}

{debt_section}

{weak_section}

{gap_section}

{avail_section}

{suggest_section}

=== END STUDENT_DATA ===
{system_instruction}"""