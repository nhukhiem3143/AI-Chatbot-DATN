import { useMemo, useState } from "react";
import { Download, Printer } from "lucide-react";
import ChartCard from "../../components/Charts/ChartCard";
import { GroupTable } from "../../components/Data/DataTable";
import StatusBox from "../../components/Data/StatusBox";
import { useStudentGroup } from "../../hooks/useStudentGroup";
import PageToolbar from "./PageToolbar";
import { exportCsv, filterGroup, rowsOf } from "../../utils/groupUtils";
import "./StudentPortal.css";
import "./StudentExams.css";

/** Lịch thi — API: schedule-group */
export default function StudentExams() {
  const { data, loading, error, reload } = useStudentGroup("schedule");
  const [q, setQ] = useState("");

  // Bọc mảng danh_sach_mon_thi vào { common, items }
  const group = useMemo(
    () => filterGroup({ common: {}, items: data?.danh_sach_mon_thi || [] }, q),
    [data, q],
  );

  return (
    <div className="page sp-exams">
      <PageToolbar
        title="Lịch thi"
        subtitle="Theo dõi ngày thi, giờ thi và phòng thi của bạn"
        query={q}
        onQuery={setQ}
        placeholder="Tìm theo môn, phòng, ngày..."
        onReload={reload}
        loading={loading}
      >
        <button
          type="button"
          className="sp-btn"
          disabled={!rowsOf(group).length}
          onClick={() => exportCsv(rowsOf(group), "lich-thi.csv")}
        >
          <Download size={15} /> Xuất CSV
        </button>
        <button
          type="button"
          className="sp-btn sp-btn-primary"
          onClick={() => window.print()}
        >
          <Printer size={15} /> In lịch thi
        </button>
      </PageToolbar>

      <StatusBox
        loading={loading}
        error={error}
        hasData={!!data}
        label="lịch thi"
        onRetry={reload}
      />
      {data && (
        <ChartCard title="Lịch thi" subtitle="Sắp xếp theo ngày thi">
          <GroupTable
            group={group}
            empty={
              q ? "Không tìm thấy kết quả phù hợp" : "Không có lịch thi sắp tới"
            }
          />
        </ChartCard>
      )}
    </div>
  );
}
