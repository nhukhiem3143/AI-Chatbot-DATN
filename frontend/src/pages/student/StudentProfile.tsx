import { Printer } from "lucide-react";
import ChartCard from "../../components/Charts/ChartCard";
import StatusBox from "../../components/Data/StatusBox";
import { useStudentGroup } from "../../hooks/useStudentGroup";
import { formatValue, isHiddenKey, labelOf } from "../../utils/format";
import InfoList from "./InfoList";
import PageToolbar from "./PageToolbar";
import "./StudentPortal.css";
import "./StudentProfile.css";

/** Các trường rác không muốn hiển thị */
const HIDDEN_KEYS = [
  "is_active",
  "last_login",
  "advisor_id",
  "last_login_at",
  "password_hash",
];

type Row = Record<string, unknown>;
type Kind = "text" | "gpa" | "percent";

/**
 * Mỗi trường được khớp theo NHÃN hiển thị (labelOf(key)) — không phân biệt hoa thường
 * và dấu tiếng Việt. `keys` chỉ là phương án dự phòng.
 * Muốn thêm cách gọi khác của cùng một trường: thêm vào mảng `labels`.
 */
type Field = { label: string; labels: string[]; keys?: string[]; kind?: Kind };

const F = {
  hoTen: { label: "Họ tên", labels: ["Họ tên"], keys: ["ho_ten"] },
  ngaySinh: { label: "Ngày sinh", labels: ["Ngày sinh"], keys: ["ngay_sinh"] },
  gioiTinh: { label: "Giới tính", labels: ["Giới tính"], keys: ["gioi_tinh"] },
  email: { label: "Email", labels: ["Email"], keys: ["email"] },
  sdt: { label: "SĐT", labels: ["SĐT", "Số điện thoại"], keys: ["sdt"] },

  nganh: {
    label: "Ngành",
    labels: ["Ngành"],
    keys: ["ten_nganh", "nganh"],
  },
  chuyenNganh: {
    label: "Chuyên ngành",
    labels: ["Chuyên ngành"],
    keys: ["ten_chuyen_nganh", "chuyen_nganh"],
  },
  heDaoTao: {
    label: "Hệ đào tạo",
    labels: ["Hệ đào tạo"],
    keys: ["ten_he", "he_dao_tao"],
  },
  maCtdt: { label: "Mã CTĐT", labels: ["Mã CTĐT"], keys: ["ma_ctdt"] },
  namNhapHoc: {
    label: "Năm nhập học",
    labels: ["Năm nhập học"],
    keys: ["nam_nhap_hoc"],
  },

  trangThai: {
    label: "Trạng thái",
    labels: ["Trạng thái", "Trạng thái học tập"],
    keys: ["trang_thai_hoc_tap", "trang_thai"],
  },
  mucCanhBao: {
    label: "Mức cảnh báo",
    labels: ["Mức cảnh báo", "Cảnh báo học vụ"],
    keys: ["muc_canh_bao"],
  },

  gpaTichLuy: {
    label: "GPA tích lũy",
    labels: ["GPA tích lũy", "Điểm TB", "Điểm trung bình"],
    keys: ["gpa_tich_luy", "diem_so_trung_binh"],
    kind: "gpa",
  },
  tinChiDat: {
    label: "Tín chỉ đạt",
    labels: ["Tín chỉ đạt", "Tín chỉ tích lũy"],
    keys: ["tin_chi_da_dat", "tong_tin_chi_dat"],
  },
  tongTinChi: {
    label: "Tổng tín chỉ yêu cầu",
    labels: ["Tổng tín chỉ yêu cầu", "Tổng tín chỉ CTĐT"],
    keys: ["tong_tin_chi_yeu_cau", "tong_tin_chi"],
  },
  phanTramHoanThanh: {
    label: "% hoàn thành",
    labels: ["% hoàn thành", "Tỷ lệ hoàn thành"],
    keys: ["phan_tram_hoan_thanh"],
    kind: "percent",
  },
  xepLoai: {
    label: "Xếp loại học lực",
    labels: ["Xếp loại học lực", "Xếp loại"],
    keys: ["xep_loai_hoc_luc"],
  },

  hocKyHienTai: {
    label: "Học kỳ hiện tại (ước tính)",
    labels: ["Học kỳ hiện tại ước tính", "Học kỳ hiện tại"],
    keys: ["hoc_ky_hien_tai_uoc_tinh"],
  },
  hkGanNhat: {
    label: "Học kỳ gần nhất",
    labels: ["HK gần nhất"],
    keys: ["hoc_ky_gan_nhat"],
  },
  namHocGanNhat: {
    label: "Năm học gần nhất",
    labels: ["Năm học gần nhất"],
    keys: ["nam_hoc_gan_nhat"],
  },
  tongHocKy: {
    label: "Tổng học kỳ yêu cầu",
    labels: ["Tổng học kỳ yêu cầu", "Tổng học kỳ"],
    keys: ["tong_hoc_ky_yeu_cau", "tong_hoc_ky"],
  },
  namHocHienTai: {
    label: "Năm học hiện tại",
    labels: ["Năm học hiện tại"],
    keys: ["nam_hoc_hien_tai"],
  },
  tinChiDangKy: {
    label: "Tín chỉ đã đăng ký",
    labels: ["Tín chỉ đã đăng ký"],
    keys: ["tin_chi_da_dang_ky"],
  },
  gpaGanNhat: {
    label: "GPA học kỳ gần nhất",
    labels: ["GPA học kỳ gần nhất"],
    keys: ["gpa_hoc_ky_gan_nhat"],
    kind: "gpa",
  },
  gpaToiThieu: {
    label: "GPA tối thiểu tốt nghiệp",
    labels: ["GPA tối thiểu tốt nghiệp", "Điều kiện tốt nghiệp GPA"],
    keys: ["dieu_kien_tot_nghiep_gpa"],
    kind: "gpa",
  },

  tongMonDaHoc: {
    label: "Tổng môn đã học",
    labels: ["Tổng môn đã học"],
    keys: ["tong_mon_da_hoc"],
  },
  soMonDat: {
    label: "Số môn đạt",
    labels: ["Số môn đạt"],
    keys: ["so_mon_dat"],
  },
  soMonDangHoc: {
    label: "Số môn đang học",
    labels: ["Số môn đang học"],
    keys: ["so_mon_dang_hoc"],
  },
  soMonTruot: {
    label: "Số môn trượt",
    labels: ["Số môn trượt"],
    keys: ["so_mon_truot"],
  },
  soMonNo: { label: "Số môn nợ", labels: ["Số môn nợ"], keys: ["so_mon_no"] },
  truotNhieuLan: {
    label: "Số môn trượt nhiều lần",
    labels: ["Số môn trượt nhiều lần"],
    keys: ["so_mon_truot_nhieu_lan"],
  },
} satisfies Record<string, Field>;

const PERSONAL = [F.ngaySinh, F.gioiTinh, F.email, F.sdt];
const PROGRAM = [
  F.nganh,
  F.chuyenNganh,
  F.heDaoTao,
  F.maCtdt,
  F.namNhapHoc,
  F.tongHocKy,
];
const PROGRESS = [
  F.hocKyHienTai,
  F.namHocHienTai,
  F.hkGanNhat,
  F.namHocGanNhat,
  F.tinChiDangKy,
  F.gpaGanNhat,
];
const COURSE_STATS = [
  F.tongMonDaHoc,
  F.soMonDat,
  F.soMonDangHoc,
  F.soMonTruot,
  F.soMonNo,
  F.truotNhieuLan,
];

/** Chuẩn hóa nhãn: bỏ dấu, hạ chữ thường, chỉ giữ chữ/số/% */
const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9%]+/g, " ")
    .trim();

const isPrimitive = (v: unknown) => typeof v !== "object" || v === null;
const hasValue = (v: unknown) => v !== null && v !== undefined && v !== "";

const ALL_LABELS = new Set(
  Object.values(F as Record<string, Field>).flatMap((f) => f.labels.map(norm)),
);

type Resolved = { key: string; raw: unknown; text: string };

function format(kind: Kind | undefined, key: string, raw: unknown): string {
  const n = Number(raw);
  if (kind === "gpa" && Number.isFinite(n)) return n.toFixed(2);
  if (kind === "percent" && Number.isFinite(n))
    return `${Math.round(n * 100) / 100}%`;
  return String(formatValue(key, raw));
}

function initials(name: string | undefined): string {
  if (!name) return "SV";
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

/** Hồ sơ cá nhân — API: profile-group { ma_sv, details, overview, statistics } */
export default function StudentProfile() {
  const { data, loading, error, reload } = useStudentGroup("profile");

  const all: Row = data
    ? {
        ma_sv: data.ma_sv,
        ...(data.details as Row),
        ...(data.overview as Row),
        ...(data.statistics as Row),
      }
    : {};

  /** Bảng tra: nhãn chuẩn hóa → các (key, giá trị) có nhãn đó */
  const entries = Object.entries(all).filter(
    ([k, v]) => !HIDDEN_KEYS.includes(k) && !isHiddenKey(k) && isPrimitive(v),
  );
  const byLabel = new Map<string, [string, unknown][]>();
  for (const [k, v] of entries) {
    const l = norm(String(labelOf(k)));
    byLabel.set(l, [...(byLabel.get(l) ?? []), [k, v]]);
  }

  /** Ưu tiên key chính xác của API; không khớp mới dò theo nhãn hiển thị */
  function resolve(f: Field): Resolved | null {
    for (const k of f.keys ?? []) {
      if (hasValue(all[k]))
        return { key: k, raw: all[k], text: format(f.kind, k, all[k]) };
    }
    for (const l of f.labels) {
      const hit = byLabel.get(norm(l))?.find(([, v]) => hasValue(v));
      if (hit)
        return {
          key: hit[0],
          raw: hit[1],
          text: format(f.kind, hit[0], hit[1]),
        };
    }
    return null;
  }

  const R = new Map<Field, Resolved | null>();
  for (const f of Object.values(F) as Field[]) R.set(f, resolve(f));
  const val = (f: Field) => R.get(f)?.text ?? null;
  const raw = (f: Field) => R.get(f)?.raw;

  /** Trường đã dùng (kể cả các dòng trùng nhãn) → không lặp lại ở "Thông tin khác" */
  const usedKeys = new Set<string>(["ma_sv"]);
  R.forEach((r) => r && usedKeys.add(r.key));
  for (const [k] of entries) {
    if (ALL_LABELS.has(norm(String(labelOf(k))))) usedKeys.add(k);
  }
  const hidden = [...HIDDEN_KEYS, ...usedKeys];
  const hasExtra = entries.some(([k]) => !usedKeys.has(k));

  const hoTen = val(F.hoTen);
  const trangThai = val(F.trangThai);
  const mucCanhBao = val(F.mucCanhBao);
  const xepLoai = val(F.xepLoai);
  const gpaNum = Number(raw(F.gpaTichLuy));
  const gpaMin = Number(raw(F.gpaToiThieu));
  const gpaBelowMin =
    Number.isFinite(gpaNum) && Number.isFinite(gpaMin) && gpaNum < gpaMin;
  const pctRaw = Number(raw(F.phanTramHoanThanh));
  const pct = Number.isFinite(pctRaw) ? Math.max(0, Math.min(100, pctRaw)) : 0;
  const hasWarning = !!mucCanhBao && !/^(không|khong|0|none)/i.test(mucCanhBao);

  const kv = (fields: Field[]) => (
    <dl className="sp-pf-kv">
      {fields.map((f) => (
        <div className="sp-pf-kv-row" key={f.label}>
          <dt>{f.label}</dt>
          <dd>{val(f) ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );

  return (
    <div className="page sp-profile">
      <PageToolbar
        title="Hồ sơ cá nhân"
        subtitle="Thông tin sinh viên và thống kê học tập"
        onReload={reload}
        loading={loading}
      >
        <button
          type="button"
          className="sp-btn sp-btn-primary"
          onClick={() => window.print()}
        >
          <Printer size={15} /> In hồ sơ
        </button>
      </PageToolbar>

      <StatusBox
        loading={loading}
        error={error}
        hasData={!!data}
        label="hồ sơ"
        onRetry={reload}
      />

      {data && (
        <div className="sp-pf">
          <section className="sp-pf-hero">
            <div className="sp-pf-avatar" aria-hidden="true">
              {initials(hoTen ?? undefined)}
            </div>
            <div className="sp-pf-hero-main">
              <h2 className="sp-pf-name">{hoTen ?? "Chưa có họ tên"}</h2>
              <p className="sp-pf-sub">
                <span>{data.ma_sv}</span>
                {val(F.nganh) && <span>{val(F.nganh)}</span>}
                {val(F.heDaoTao) && <span>{val(F.heDaoTao)}</span>}
              </p>
            </div>
            <div className="sp-pf-badges">
              {trangThai && (
                <span className="sp-pf-badge sp-pf-badge-ok">{trangThai}</span>
              )}
              {hasWarning && (
                <span className="sp-pf-badge sp-pf-badge-warn">
                  {mucCanhBao}
                </span>
              )}
            </div>
          </section>

          <section className="sp-pf-metrics">
            <div className="sp-pf-metric">
              <span className="sp-pf-metric-label">GPA tích lũy</span>
              <strong
                className={
                  "sp-pf-metric-value" + (gpaBelowMin ? " is-danger" : "")
                }
              >
                {val(F.gpaTichLuy) ?? "—"}
              </strong>
              {val(F.gpaToiThieu) && (
                <span className="sp-pf-metric-hint">
                  Tối thiểu tốt nghiệp {val(F.gpaToiThieu)}
                </span>
              )}
            </div>

            <div className="sp-pf-metric">
              <span className="sp-pf-metric-label">Tín chỉ đạt</span>
              <strong className="sp-pf-metric-value">
                {val(F.tinChiDat) ?? "—"}
              </strong>
              {val(F.tongTinChi) && (
                <span className="sp-pf-metric-hint">
                  trên {val(F.tongTinChi)} tín chỉ yêu cầu
                </span>
              )}
            </div>

            <div className="sp-pf-metric">
              <span className="sp-pf-metric-label">Hoàn thành</span>
              <strong className="sp-pf-metric-value">
                {val(F.phanTramHoanThanh) ?? "—"}
              </strong>
              <div
                className="sp-pf-bar"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(pct)}
                aria-label="Tiến độ hoàn thành chương trình"
              >
                <span style={{ width: `${pct}%` }} />
              </div>
            </div>

            <div className="sp-pf-metric">
              <span className="sp-pf-metric-label">Xếp loại học lực</span>
              <strong
                className={
                  "sp-pf-metric-value" +
                  (xepLoai && /yếu|kém/i.test(xepLoai) ? " is-danger" : "")
                }
              >
                {xepLoai ?? "—"}
              </strong>
            </div>
          </section>

          <div className="sp-pf-grid">
            <ChartCard
              title="Thông tin cá nhân"
              subtitle={`Mã SV: ${data.ma_sv}`}
            >
              {kv(PERSONAL)}
            </ChartCard>

            <ChartCard title="Chương trình đào tạo">{kv(PROGRAM)}</ChartCard>

            <ChartCard title="Tiến độ học tập">{kv(PROGRESS)}</ChartCard>

            <ChartCard title="Thống kê môn học">
              <div className="sp-pf-tiles">
                {COURSE_STATS.map((f) => (
                  <div className="sp-pf-tile" key={f.label}>
                    <span>{f.label.replace(/^(Tổng |Số )/, "")}</span>
                    <strong>{val(f) ?? "—"}</strong>
                  </div>
                ))}
              </div>
            </ChartCard>
          </div>

          {hasExtra && (
            <ChartCard title="Thông tin khác" className="sp-pf-extra">
              <InfoList data={all} hide={hidden} />
            </ChartCard>
          )}
        </div>
      )}
    </div>
  );
}
