import { useMemo, useState } from "react";
import ChartCard from "../../components/Charts/ChartCard";
import { GroupTable } from "../../components/Data/DataTable";
import StatusBox from "../../components/Data/StatusBox";
import { useStudentGroup } from "../../hooks/useStudentGroup";
import PageToolbar from "./PageToolbar";
import { filterGroup } from "../../utils/groupUtils";
import "./StudentPortal.css";
import "./StudentRegister.css";

type TabKey = "suggested" | "available" | "history";

/**
 * Cột ẩn ở TẤT CẢ các bảng của trang Đăng ký tín chỉ.
 * Viết thường, không dấu, không cách, không "_"
 * Ví dụ "Tổng TC mong muốn" → "tongtcmongmuon" (ma_sv → "masv").
 */
const HIDDEN_COLUMNS = new Set([
  "tongtcmongmuon", // Tổng TC mong muốn
  "loaimon", // Loại môn
  "somondadattrongnhom", // Số môn đã đạt trong nhóm
  "masv", // Mã SV
  "mssv",
  "masinhvien",
  "hoten", // Họ tên
  "hovaten",
  "mactdt",
  "hockychuan",
  "batbuoc", // Bắt buộc
  "thutuuutien", // Thứ tự ưu tiên
  "madangky", // Mã đăng ký
  "loaidangky", // Loại đăng ký
]);

/**
 * Thứ tự cột: cột quan trọng đứng trước, ngày tháng đứng cuối.
 * Cột không có trong danh sách sẽ nằm sau các cột này (giữ nguyên thứ tự gốc),
 * nhưng vẫn trước các cột trong LAST_COLUMNS.
 */
const COLUMN_ORDER = [
  "mamon", // Mã môn
  "tenmon", // Tên môn
  "sotinchi", // Số tín chỉ
  "malophp", // Mã lớp học phần
  "tenlophp", // Tên lớp học phần
  "giangvien", // Giảng viên
  "hocky", // Học kỳ
  "hockythucte", // Học kỳ thực tế
  "namhoc", // Năm học
  "nhomtuchon", // Nhóm tự chọn
  "montienquyetconthieu", // Môn tiên quyết còn thiếu
  "trangthaidangky", // Trạng thái đăng ký
  "trangthai", // Trạng thái
];
const LAST_COLUMNS = ["ngaydangky"]; // Ngày đăng ký — luôn ở cuối

/** Chuẩn hoá tên cột: bỏ dấu, chữ thường, bỏ mọi ký tự không phải chữ/số */
const normalizeKey = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

/** Vị trí cột: nhỏ → đứng trước. Cột lạ nằm giữa nhóm ưu tiên và nhóm cuối */
const rank = (key: string) => {
  const k = normalizeKey(key);
  const last = LAST_COLUMNS.indexOf(k);
  if (last !== -1) return 2000 + last;
  const first = COLUMN_ORDER.indexOf(k);
  return first !== -1 ? first : 1000;
};

/** Ngày ISO (2026-11-16T10:42:55.000Z) → 16/11/2026 17:42 (giờ Việt Nam) */
const formatValue = (key: string, value: unknown) => {
  if (LAST_COLUMNS.includes(normalizeKey(key)) && typeof value === "string") {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleString("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    }
  }
  return value;
};

/** Ẩn cột + sắp xếp lại thứ tự + định dạng ngày cho một dòng */
const transformRow = (obj: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(obj)
      .filter(([k]) => !HIDDEN_COLUMNS.has(normalizeKey(k)))
      .sort(([a], [b]) => rank(a) - rank(b)) // sort ổn định: cột cùng hạng giữ thứ tự gốc
      .map(([k, v]) => [k, formatValue(k, v)]),
  );

/** Áp dụng cho group { common, items } */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function prepareGroup<T extends { common?: any; items?: any[] }>(group: T): T {
  return {
    ...group,
    common: group.common ? transformRow(group.common) : group.common,
    items: group.items?.map((it) =>
      it && typeof it === "object" ? transformRow(it) : it,
    ),
  };
}

/** Đăng ký tín chỉ — API: progress-group */
export default function StudentRegister() {
  const { data, loading, error, reload } = useStudentGroup("progress");
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<TabKey>("suggested"); // mặc định: Gợi ý

  // Bọc mảng thô vào { common, items }, lọc tìm kiếm rồi ẩn/sắp xếp cột
  const suggested = useMemo(
    () =>
      prepareGroup(
        filterGroup(
          { common: {}, items: data?.goi_y_dang_ky?.courses || [] },
          q,
        ),
      ),
    [data, q],
  );
  const available = useMemo(
    () =>
      prepareGroup(
        filterGroup({ common: {}, items: data?.mon_co_the_dang_ky || [] }, q),
      ),
    [data, q],
  );
  const registrations = useMemo(
    () =>
      prepareGroup(
        filterGroup({ common: {}, items: data?.mon_da_dang_ky || [] }, q),
      ),
    [data, q],
  );

  const noResult = "Không tìm thấy kết quả phù hợp";

  // Cấu hình từng mục: nhãn nút, tiêu đề bảng, dữ liệu, thông báo rỗng
  const tabs = {
    suggested: {
      label: "Gợi ý học kỳ tới",
      title: "Gợi ý môn học kỳ tới",
      subtitle: `Tổng ${data?.goi_y_dang_ky?.totalCredits ?? 0} tín chỉ`,
      group: suggested,
      empty: q ? noResult : "Chưa có gợi ý",
    },
    available: {
      label: "Môn có thể đăng ký",
      title: "Môn có thể đăng ký",
      subtitle: undefined,
      group: available,
      empty: q ? noResult : "Chưa có môn có thể đăng ký",
    },
    history: {
      label: "Lịch sử đăng ký",
      title: "Lịch sử đăng ký lớp học phần",
      subtitle: undefined,
      group: registrations,
      empty: q ? noResult : "Chưa có lịch sử đăng ký",
    },
  } as const;

  const order: TabKey[] = ["suggested", "available", "history"];
  const active = tabs[tab];

  return (
    <div className="page sp-register">
      <PageToolbar
        title="Đăng ký tín chỉ"
        subtitle="Gợi ý môn học kỳ tới và các môn có thể đăng ký"
        query={q}
        onQuery={setQ}
        placeholder="Tìm môn học, mã môn..."
        onReload={reload}
        loading={loading}
      />

      <StatusBox
        loading={loading}
        error={error}
        hasData={!!data}
        label="dữ liệu đăng ký"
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
            {order.map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                id={`sp-tab-${key}`}
                aria-selected={key === tab}
                aria-controls="sp-tabpanel"
                className={`sp-tab${key === tab ? " is-active" : ""}`}
                onClick={() => setTab(key)}
              >
                {tabs[key].label}
              </button>
            ))}
          </div>

          <div
            id="sp-tabpanel"
            role="tabpanel"
            aria-labelledby={`sp-tab-${tab}`}
            className="sp-panel"
          >
            <ChartCard
              key={tab}
              title={active.title}
              subtitle={active.subtitle}
            >
              <GroupTable group={active.group} empty={active.empty} />
            </ChartCard>
          </div>
        </div>
      )}
    </div>
  );
}
