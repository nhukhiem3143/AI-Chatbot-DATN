import { useMemo, useState } from "react";
import ChartCard from "../../components/Charts/ChartCard";
import { GroupTable } from "../../components/Data/DataTable";
import StatusBox from "../../components/Data/StatusBox";
import { useStudentGroup } from "../../hooks/useStudentGroup";
import PageToolbar from "./PageToolbar";
import { filterGroup } from "../../utils/groupUtils";
import "./StudentPortal.css";
import "./StudentRegister.css";

/** Đăng ký tín chỉ — API: progress-group */
export default function StudentRegister() {
  const { data, loading, error, reload } = useStudentGroup("progress");
  const [q, setQ] = useState("");

  // Bọc mảng thô vào { common, items } và map đúng key mới từ backend
  const suggested = useMemo(
    () =>
      filterGroup({ common: {}, items: data?.goi_y_dang_ky?.courses || [] }, q),
    [data, q],
  );
  const available = useMemo(
    () => filterGroup({ common: {}, items: data?.mon_co_the_dang_ky || [] }, q),
    [data, q],
  );
  const registrations = useMemo(
    () => filterGroup({ common: {}, items: data?.mon_da_dang_ky || [] }, q),
    [data, q],
  );

  const noResult = "Không tìm thấy kết quả phù hợp";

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
          <div className="sp-register-readonly">
            Hiện chỉ xem danh sách môn học — chức năng gửi đăng ký sẽ được bổ
            sung sau.
          </div>
          <ChartCard
            title="Gợi ý môn học kỳ tới"
            subtitle={`Tổng ${data.goi_y_dang_ky?.totalCredits ?? 0} tín chỉ`}
          >
            <GroupTable
              group={suggested}
              empty={q ? noResult : "Chưa có gợi ý"}
            />
          </ChartCard>
          <ChartCard title="Môn có thể đăng ký">
            <GroupTable
              group={available}
              empty={q ? noResult : "Chưa có môn có thể đăng ký"}
            />
          </ChartCard>
          <ChartCard title="Lịch sử đăng ký lớp học phần">
            <GroupTable
              group={registrations}
              empty={q ? noResult : "Chưa có lịch sử đăng ký"}
            />
          </ChartCard>
        </div>
      )}
    </div>
  );
}
