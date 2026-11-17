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

/** Tiến độ học tập — API: progress-group */
export default function StudentProgress() {
  const { data, loading, error, reload } = useStudentGroup("progress");
  const [q, setQ] = useState("");

  // Bọc dữ liệu mảng thành object { common, items } để GroupTable hiểu
  const progress = useMemo(
    () => filterGroup({ common: {}, items: data?.tien_do || [] }, q),
    [data, q],
  );
  const debt = useMemo(
    () => filterGroup({ common: {}, items: data?.mon_no || [] }, q),
    [data, q],
  );
  const curriculum = useMemo(
    () => filterGroup({ common: {}, items: data?.chuong_trinh || [] }, q),
    [data, q],
  );

  const noResult = "Không tìm thấy kết quả phù hợp";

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
          disabled={!rowsOf(progress).length}
          onClick={() => exportCsv(rowsOf(progress), "tien-do-hoc-tap.csv")}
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
          <ChartCard title="Tiến độ học tập" subtitle="Trạng thái từng môn">
            <GroupTable
              group={progress}
              pageSize={15}
              empty={q ? noResult : undefined}
            />
          </ChartCard>
          <ChartCard title="Môn nợ" className="sp-progress-debt">
            <GroupTable
              group={debt}
              empty={q ? noResult : "Bạn không có môn nợ"}
            />
          </ChartCard>
          <ChartCard title="Chương trình đào tạo chuẩn">
            <GroupTable
              group={curriculum}
              pageSize={15}
              empty={q ? noResult : undefined}
            />
          </ChartCard>
        </div>
      )}
    </div>
  );
}
