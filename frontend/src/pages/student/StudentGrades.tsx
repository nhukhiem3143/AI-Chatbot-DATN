import { useMemo, useState } from "react";
import { Award, BookOpenCheck, Download, ShieldCheck } from "lucide-react";
import ChartCard from "../../components/Charts/ChartCard";
import StatCard from "../../components/Charts/StatCard";
import { COLORS } from "../../components/Charts/chartTheme";
import DataTable, { GroupTable } from "../../components/Data/DataTable";
import StatusBox from "../../components/Data/StatusBox";
import { useStudentGroup } from "../../hooks/useStudentGroup";
import { num } from "../../utils/format";
import PageToolbar from "./PageToolbar";
import {
  cleanGroup,
  cleanObject,
  exportCsv,
  filterGroup,
  rowsOf,
} from "../../utils/groupUtils";
import "./StudentPortal.css";
import "./StudentGrades.css";

type TabKey = "grades" | "semesters" | "weak";

// Nhãn tiếng Việt cho các key — chỉnh lại cho khớp key thật của API nếu cần.
// Key không có trong map sẽ tự chuyển "ten_key" -> "Ten key".
const LABELS: Record<string, string> = {
  ma_ctdt: "Mã CTĐT",
  nam_nhap_hoc: "Năm nhập học",
  tin_chi_yeu_cau_tot_nghiep: "Tín chỉ yêu cầu TN",
  tong_tin_chi_ctdt: "Tổng tín chỉ CTĐT",
  so_ky_chuan: "Số kỳ chuẩn",
  gpa_toi_thieu_tot_nghiep: "GPA tối thiểu TN",
  tin_chi_dat: "Tín chỉ đạt",
  tong_tin_chi_dat: "Tín chỉ đạt",
  tin_chi_con_lai: "Tín chỉ còn lại",
  phan_tram_hoan_thanh: "% hoàn thành",
  xep_loai_hoc_luc: "Xếp loại học lực",
  trang_thai_tot_nghiep: "Trạng thái TN",
  gpa_tich_luy: "GPA tích lũy",
  gpa_hoc_ky: "GPA học kỳ",
  gpa_hien_tai: "GPA hiện tại",
  so_ky_con_lai_min: "Số kỳ còn lại (min)",
  so_ky_con_lai_tb: "Số kỳ còn lại (TB)",
  nam_du_kien_tot_nghiep: "Năm dự kiến TN",
  muc_canh_bao: "Mức cảnh báo",
  so_mon_truot_nhieu_lan: "Môn trượt nhiều lần",
  tong_mon_no: "Tổng môn nợ",
  khuyen_nghi: "Khuyến nghị",
};
const HIDDEN = new Set(["ma_sv", "ho_ten"]);

const labelOf = (k: string) =>
  LABELS[k] || k.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Obj = Record<string, any> | undefined | null;

/** Gộp 3 nhóm thông tin thành 1 khối, mỗi nhóm là 1 hàng ngang. */
function ProfileBand({
  name,
  groups,
}: {
  name?: string;
  groups: { title: string; obj: Obj }[];
}) {
  const seen = new Map<string, string>(); // key -> value đã hiển thị (bỏ trùng)
  const rows = groups
    .map((g) => {
      const items = Object.entries(g.obj || {}).filter(([k, v]) => {
        if (HIDDEN.has(k) || v === null || v === undefined || v === "")
          return false;
        if (typeof v === "object") return false;
        const val = String(v);
        if (seen.get(k) === val) return false;
        seen.set(k, val);
        return true;
      });
      return { title: g.title, items };
    })
    .filter((r) => r.items.length);

  return (
    <ChartCard title="Hồ sơ học tập" subtitle={name}>
      <div className="sp-band">
        {rows.map((r) => (
          <div className="sp-band-row" key={r.title}>
            <div className="sp-band-title">{r.title}</div>
            <div className="sp-band-items">
              {r.items.map(([k, v]) => (
                <div
                  className={`sp-band-item${String(v).length > 28 ? " wide" : ""}`}
                  key={k}
                >
                  <span className="sp-band-label">{labelOf(k)}</span>
                  <span className="sp-band-value">
                    {String(v)}
                    {k.includes("phan_tram") ? "%" : ""}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </ChartCard>
  );
}

/** Điểm số — API: academic-group { ma_sv, gpa:{student,semesters}, grades, warning, weakCourses, graduation } */
export default function StudentGrades() {
  const { data, loading, error, reload } = useStudentGroup("academic");
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<TabKey>("grades"); // mặc định: bảng điểm chi tiết

  const student = data?.gpa?.student || {};
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const semesters: any[] = data?.gpa?.semesters || [];
  const latest = semesters[0] || {}; // API sắp xếp học kỳ mới nhất trước
  const warning = data?.warning || {};
  const earned = num(student.tin_chi_dat ?? student.tong_tin_chi_dat);
  const total = num(student.tin_chi_yeu_cau_tot_nghiep);

  const grades = useMemo(() => filterGroup(data?.grades, q), [data, q]);
  const weak = useMemo(() => cleanGroup(data?.weakCourses), [data]);
  const semRows = useMemo(
    () => semesters.map(cleanObject),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  const tabs: { key: TabKey; label: string; count: number }[] = [
    {
      key: "grades",
      label: "Bảng điểm chi tiết",
      count: rowsOf(grades).length,
    },
    { key: "semesters", label: "GPA theo học kỳ", count: semRows.length },
    { key: "weak", label: "Môn học yếu", count: rowsOf(weak).length },
  ];

  const mucCb = String(warning.muc_canh_bao || "").toLowerCase();
  // "Không", "Bình thường" hoặc chưa có dữ liệu => không bị cảnh báo
  const isNoWarning =
    !mucCb || mucCb.includes("không") || mucCb.includes("bình thường");

  const stats = [
    {
      label: "GPA tích lũy",
      value: num(latest.gpa_tich_luy).toFixed(2),
      icon: <Award size={18} />,
      color: COLORS.primary,
      sub: `Xếp loại ${student.xep_loai_hoc_luc || "Chưa có"}`,
      spark: [...semesters].reverse().map((s) => num(s.gpa_tich_luy)),
    },
    {
      label: "GPA kỳ gần nhất",
      value: num(latest.gpa_hoc_ky).toFixed(2),
      icon: <BookOpenCheck size={18} />,
      color: COLORS.teal,
      sub: latest.hoc_ky
        ? `HK${latest.hoc_ky} · ${latest.nam_hoc}`
        : "Chưa có dữ liệu",
      spark: undefined,
    },
    {
      label: "Cảnh báo học vụ",
      value: isNoWarning ? "Không" : "Có",
      icon: <ShieldCheck size={18} />,
      color: isNoWarning ? COLORS.green : COLORS.rose,
      sub: warning.khuyen_nghi || `${earned}/${total} tín chỉ`,
      spark: undefined,
    },
  ];

  return (
    <div className="page sp-grades">
      <PageToolbar
        title="Điểm số"
        subtitle="GPA, bảng điểm chi tiết và cảnh báo học vụ"
        query={q}
        onQuery={(v: string) => {
          setQ(v);
          if (v) setTab("grades"); // tìm kiếm áp dụng cho bảng điểm chi tiết
        }}
        placeholder="Tìm môn trong bảng điểm..."
        onReload={reload}
        loading={loading}
      >
        <button
          type="button"
          className="sp-btn"
          disabled={!rowsOf(grades).length}
          onClick={() => exportCsv(rowsOf(grades), "bang-diem.csv")}
        >
          <Download size={15} /> Xuất bảng điểm
        </button>
      </PageToolbar>

      <StatusBox
        loading={loading}
        error={error}
        hasData={!!data}
        label="điểm số"
        onRetry={reload}
      />
      {data && (
        <div className="sp-stack">
          {/* Hàng 1: 3 thẻ thống kê (PC) / dải gọn 3 ô (mobile) */}
          <div className="grid grid-3">
            {stats.map((s) => (
              <StatCard
                key={s.label}
                label={s.label}
                value={s.value}
                icon={s.icon}
                color={s.color}
                sub={s.sub}
                spark={s.spark}
              />
            ))}
          </div>
          <div className="sp-kpis">
            {stats.map((s) => (
              <div
                className="sp-kpi"
                key={s.label}
                style={{ borderLeftColor: s.color }}
              >
                <span className="sp-kpi-label">{s.label}</span>
                <span className="sp-kpi-value">{s.value}</span>
                <span className="sp-kpi-sub">{s.sub}</span>
              </div>
            ))}
          </div>

          {/* Hàng 2: hồ sơ học tập — 3 nhóm gộp, mỗi nhóm 1 hàng ngang */}
          <ProfileBand
            name={student.ho_ten}
            groups={[
              { title: "Học lực & tốt nghiệp", obj: student },
              { title: "Dự đoán tốt nghiệp", obj: data.graduation },
              { title: "Cảnh báo học vụ", obj: data.warning },
            ]}
          />

          {/* Hàng 3: nút chọn bảng + bảng (toàn chiều rộng) */}
          <div className="sp-grades-layout">
            <section className="sp-grades-main">
              <div
                className="sp-tabs"
                role="tablist"
                aria-label="Chọn bảng hiển thị"
              >
                {tabs.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={tab === t.key}
                    className={`sp-tab${tab === t.key ? " active" : ""}`}
                    onClick={() => setTab(t.key)}
                  >
                    {t.label}
                    <span className="sp-tab-count">{t.count}</span>
                  </button>
                ))}
              </div>

              {tab === "grades" && (
                <ChartCard title="Bảng điểm chi tiết">
                  <GroupTable
                    group={grades}
                    pageSize={15}
                    empty={q ? "Không tìm thấy kết quả phù hợp" : undefined}
                  />
                </ChartCard>
              )}

              {tab === "semesters" && (
                <ChartCard title="GPA theo học kỳ">
                  <DataTable
                    rows={semRows}
                    columns={[
                      "nam_hoc",
                      "hoc_ky",
                      "gpa_hoc_ky",
                      "gpa_tich_luy",
                      "tong_tin_chi_dang_ky",
                    ]}
                  />
                </ChartCard>
              )}

              {tab === "weak" && (
                <ChartCard
                  title="Môn học yếu"
                  subtitle="Các môn từng trượt"
                  className="sp-grades-weak"
                >
                  <GroupTable group={weak} empty="Không có môn học yếu" />
                </ChartCard>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
