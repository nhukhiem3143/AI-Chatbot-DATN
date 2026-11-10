import { Printer } from "lucide-react";
import ChartCard from "../../components/Charts/ChartCard";
import StatusBox from "../../components/Data/StatusBox";
import { useStudentGroup } from "../../hooks/useStudentGroup";
import InfoList from "./InfoList";
import PageToolbar from "./PageToolbar";
import "./StudentPortal.css";

/** Hồ sơ cá nhân — API: profile-group { ma_sv, details, overview, statistics }
 *  Các trường nội bộ (is_active, last_login, advisor_id...) được InfoList tự ẩn. */
export default function StudentProfile() {
  const { data, loading, error, reload } = useStudentGroup("profile");
  return (
    <div className="page">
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
        <div className="sp-stack">
          <ChartCard
            title="Thông tin sinh viên"
            subtitle={`Mã SV: ${data.ma_sv}`}
          >
            <InfoList data={data.details} />
          </ChartCard>
          <div className="sp-cols">
            <ChartCard title="Tổng quan">
              <InfoList data={data.overview} />
            </ChartCard>
            <ChartCard title="Thống kê học tập">
              <InfoList data={data.statistics} />
            </ChartCard>
          </div>
        </div>
      )}
    </div>
  );
}
