import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import ChartCard from "../../components/Charts/ChartCard";
import { GroupTable } from "../../components/Data/DataTable";
import StatusBox from "../../components/Data/StatusBox";
import { useStudentGroup } from "../../hooks/useStudentGroup";
import PageToolbar from "./PageToolbar";
import { exportCsv, filterGroup, rowsOf } from "../../utils/groupUtils";
import "./StudentPortal.css";
import "./StudentProgress.css";

type TabKey = "progress" | "debt" | "curriculum";

/** Cột ẩn ở TẤT CẢ các bảng (viết thường, không dấu, không cách, không _) */
const HIDDEN_ALL = [
  "masv",
  "mssv",
  "masinhvien",
  "hoten",
  "hovaten",
  "mactdt",
  "hockychuan",
];

/** Cột ẩn CHỈ ở bảng "Tiến độ học tập" — thêm tên cột vào đây */
const HIDDEN_PROGRESS = ["batbuoc", "thutuuutien"]; // Bắt buộc, Thứ tự ưu tiên

const norm = (k: string) =>
  k
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const isHiddenCol = (k: string, list: string[]) => {
  const n = norm(k);
  return list.some((h) => n === h || n.startsWith(h));
};

/** Bỏ các cột ẩn khỏi từng dòng dữ liệu (trước khi lọc & hiển thị) */
const stripCols = (items: any[], list: string[]) =>
  items.map((row) =>
    row && typeof row === "object" && !Array.isArray(row)
      ? Object.fromEntries(
          Object.entries(row).filter(([k]) => !isHiddenCol(k, list)),
        )
      : row,
  );

/* ---------- Học kỳ ---------- */
type Term = { key: string; label: string; year: number; semester: number };

/** Lấy học kỳ THỰC HỌC của một dòng; môn chưa học trả về null */
const termOf = (row: any): Term | null => {
  const entries = Object.entries(row ?? {});
  const find = (test: (n: string) => boolean) =>
    String(entries.find(([k]) => test(norm(k)))?.[1] ?? "").trim();

  const hk = find((n) => n.startsWith("hocky") && !n.startsWith("hockychuan"));
  const nam = find((n) => n.startsWith("namhoc"));
  if (!hk) return null;

  return {
    key: `${nam}|${hk}`,
    label: `Học kỳ ${hk}${nam ? ` (${nam})` : ""}`,
    year: parseInt(nam, 10) || 0,
    semester: Number(hk.match(/\d+/)?.[0] ?? 0),
  };
};

/** Danh sách học kỳ có trong dữ liệu, mới nhất đứng đầu */
const listTerms = (items: any[]) => {
  const map = new Map<string, Term>();
  for (const row of items) {
    const t = termOf(row);
    if (t) map.set(t.key, t);
  }
  return [...map.values()].sort(
    (a, b) => b.year - a.year || b.semester - a.semester,
  );
};

/** Tiến độ học tập — API: progress-group */
export default function StudentProgress() {
  const { data, loading, error, reload } = useStudentGroup("progress");
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<TabKey>("progress"); // mặc định: Tiến độ
  const [term, setTerm] = useState("current"); // "current" | "all" | mã học kỳ

  const terms = useMemo(() => listTerms(data?.tien_do || []), [data]);
  const currentTerm = terms[0]; // "Kỳ này" = học kỳ mới nhất có dữ liệu

  // Không xác định được học kỳ nào thì hiện tất cả
  const selectedKey =
    term === "all"
      ? null
      : term === "current"
        ? (currentTerm?.key ?? null)
        : term;

  // Bọc dữ liệu mảng thành object { common, items } để GroupTable hiểu
  const progress = useMemo(() => {
    const all: any[] = data?.tien_do || [];
    // Lọc theo học kỳ trên dữ liệu gốc, trước khi ẩn cột
    const inTerm = selectedKey
      ? all.filter((row) => termOf(row)?.key === selectedKey)
      : all;
    return filterGroup(
      {
        common: {},
        items: stripCols(inTerm, [...HIDDEN_ALL, ...HIDDEN_PROGRESS]),
      },
      q,
    );
  }, [data, q, selectedKey]);

  const debt = useMemo(
    () =>
      filterGroup(
        { common: {}, items: stripCols(data?.mon_no || [], HIDDEN_ALL) },
        q,
      ),
    [data, q],
  );
  const curriculum = useMemo(
    () =>
      filterGroup(
        { common: {}, items: stripCols(data?.chuong_trinh || [], HIDDEN_ALL) },
        q,
      ),
    [data, q],
  );

  const noResult = "Không tìm thấy kết quả phù hợp";
  const selectedLabel =
    terms.find((t) => t.key === selectedKey)?.label ?? "Tất cả học kỳ";

  // Cấu hình từng mục: nhãn nút, tiêu đề bảng, dữ liệu, tên file CSV
  const tabs = {
    progress: {
      label: "Tiến độ",
      title: "Tiến độ học tập",
      subtitle: `Trạng thái từng môn — ${selectedLabel}`,
      group: progress,
      file: "tien-do-hoc-tap.csv",
      pageSize: 15,
      empty: q ? noResult : undefined,
    },
    debt: {
      label: "Môn nợ",
      title: "Môn nợ",
      subtitle: "Các môn cần học lại hoặc thi lại",
      group: debt,
      file: "mon-no.csv",
      pageSize: undefined,
      empty: q ? noResult : "Bạn không có môn nợ",
    },
    curriculum: {
      label: "Chương trình đào tạo",
      title: "Chương trình đào tạo chuẩn",
      subtitle: "Toàn bộ môn trong chương trình của ngành",
      group: curriculum,
      file: "chuong-trinh-dao-tao.csv",
      pageSize: 15,
      empty: q ? noResult : undefined,
    },
  } as const;

  const order: TabKey[] = ["progress", "debt", "curriculum"];
  const active = tabs[tab];
  const activeRows = rowsOf(active.group);

  return (
    <div className="page sp-progress">
      <PageToolbar
        title="Tiến độ học tập"
        subtitle="Trạng thái từng môn, môn nợ và chương trình đào tạo"
        query={q}
        onQuery={setQ}
        placeholder="Tìm theo tên môn, mã môn..."
        onReload={reload}
        loading={loading}
      >
        <button
          type="button"
          className="sp-btn"
          disabled={!activeRows.length}
          onClick={() => exportCsv(activeRows, active.file)}
        >
          <Download size={15} /> Xuất CSV
        </button>
      </PageToolbar>

      <StatusBox
        loading={loading}
        error={error}
        hasData={!!data}
        label="tiến độ học tập"
        onRetry={reload}
      />

      {data && (
        <div className="sp-stack">
          <div className="sp-filter-row">
            {/* Thanh chọn mục — chỉ hiện 1 bảng tại một thời điểm */}
            <div
              className="sp-tabs"
              role="tablist"
              aria-label="Chọn mục hiển thị"
            >
              {order.map((key) => {
                const isActive = key === tab;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    id={`sp-tab-${key}`}
                    aria-selected={isActive}
                    aria-controls="sp-tabpanel"
                    className={`sp-tab${isActive ? " is-active" : ""}`}
                    onClick={() => setTab(key)}
                  >
                    {tabs[key].label}
                  </button>
                );
              })}
            </div>

            {/* Chọn học kỳ — chỉ áp dụng cho mục Tiến độ */}
            {tab === "progress" && (
              <label className="sp-term">
                Học kỳ
                <select
                  value={currentTerm ? term : "all"}
                  onChange={(e) => setTerm(e.target.value)}
                >
                  {currentTerm && (
                    <option value="current">
                      Kỳ này — {currentTerm.label}
                    </option>
                  )}
                  <option value="all">Tất cả</option>
                  {terms.map((t) => (
                    <option key={t.key} value={t.key}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <div
            id="sp-tabpanel"
            role="tabpanel"
            aria-labelledby={`sp-tab-${tab}`}
            className={`sp-panel${tab === "debt" ? " sp-progress-debt" : ""}`}
          >
            {/* key đổi theo học kỳ để bảng quay về trang 1 */}
            <ChartCard
              key={`${tab}-${selectedKey}`}
              title={active.title}
              subtitle={active.subtitle}
            >
              <GroupTable
                group={active.group}
                pageSize={active.pageSize}
                empty={active.empty}
              />
            </ChartCard>
          </div>
        </div>
      )}
    </div>
  );
}