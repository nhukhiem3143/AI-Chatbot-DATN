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

/** Tiến độ học tập — API: progress-group */
export default function StudentProgress() {
  const { data, loading, error, reload } = useStudentGroup("progress");
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<TabKey>("progress"); // mặc định: Tiến độ

  // Bọc dữ liệu mảng thành object { common, items } để GroupTable hiểu
  const progress = useMemo(
    () =>
      filterGroup(
        {
          common: {},
          items: stripCols(data?.tien_do || [], [
            ...HIDDEN_ALL,
            ...HIDDEN_PROGRESS,
          ]),
        },
        q,
      ),
    [data, q],
  );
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

  // Cấu hình từng mục: nhãn nút, tiêu đề bảng, dữ liệu, tên file CSV
  const tabs = {
    progress: {
      label: "Tiến độ",
      title: "Tiến độ học tập",
      subtitle: "Trạng thái từng môn",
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

          <div
            id="sp-tabpanel"
            role="tabpanel"
            aria-labelledby={`sp-tab-${tab}`}
            className={`sp-panel${tab === "debt" ? " sp-progress-debt" : ""}`}
          >
            <ChartCard
              key={tab}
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
