import { useMemo, useState } from "react";
import { Download, Printer } from "lucide-react";
import ChartCard from "../../components/Charts/ChartCard";
import { GroupTable } from "../../components/Data/DataTable";
import StatusBox from "../../components/Data/StatusBox";
import { useStudentGroup } from "../../hooks/useStudentGroup";
import PageToolbar from "./PageToolbar";
import { exportCsv, filterGroup, rowsOf } from "../../utils/groupUtils";
import "./StudentPortal.css";
import "./StudentTuition.css";

/** Học phí — API: financial-group { ma_sv, common, items } */
export default function StudentTuition() {
  const { data, loading, error, reload } = useStudentGroup("financial");
  const [q, setQ] = useState("");
  const group = useMemo(() => filterGroup(data, q), [data, q]);

  return (
    <div className="page sp-tuition">
      <PageToolbar
        title="Học phí"
        subtitle="Các khoản học phí theo từng học kỳ"
        query={q}
        onQuery={setQ}
        placeholder="Tìm theo học kỳ, khoản thu..."
        onReload={reload}
        loading={loading}
      >
        <button
          type="button"
          className="sp-btn"
          disabled={!rowsOf(group).length}
          onClick={() => exportCsv(rowsOf(group), "hoc-phi.csv")}
        >
          <Download size={15} /> Xuất CSV
        </button>
        <button
          type="button"
          className="sp-btn sp-btn-primary"
          onClick={() => window.print()}
        >
          <Printer size={15} /> In
        </button>
      </PageToolbar>

      <StatusBox
        loading={loading}
        error={error}
        hasData={!!data}
        label="học phí"
        onRetry={reload}
      />
      {data && (
        <ChartCard title="Học phí" subtitle="Theo từng học kỳ">
          <GroupTable
            group={group}
            empty={
              q ? "Không tìm thấy kết quả phù hợp" : "Chưa có dữ liệu học phí"
            }
          />
        </ChartCard>
      )}
    </div>
  );
}
