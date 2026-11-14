import { useMemo, useState } from "react";
import { Award, BookOpenCheck, Download, ShieldCheck } from "lucide-react";
import ChartCard from "../../components/Charts/ChartCard";
import StatCard from "../../components/Charts/StatCard";
import { COLORS } from "../../components/Charts/chartTheme";
import DataTable, { GroupTable } from "../../components/Data/DataTable";
import StatusBox from "../../components/Data/StatusBox";
import { useStudentGroup } from "../../hooks/useStudentGroup";
import { num } from "../../utils/format";
import InfoList from "./InfoList";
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

/** Điểm số — API: academic-group { ma_sv, gpa:{student,semesters}, grades, warning, weakCourses, graduation } */
export default function StudentGrades() {
  const { data, loading, error, reload } = useStudentGroup("academic");
  const [q, setQ] = useState("");

  const student = data?.gpa?.student || {};
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const semesters: any[] = data?.gpa?.semesters || [];
  const latest = semesters[0] || {}; // API sắp xếp học kỳ mới nhất trước
  const warning = data?.warning || {};
  const earned = num(student.tong_tin_chi_dat);
  const total = num(student.tin_chi_yeu_cau_tot_nghiep);

  const grades = useMemo(() => filterGroup(data?.grades, q), [data, q]);
  const weak = useMemo(() => cleanGroup(data?.weakCourses), [data]);
  const semRows = useMemo(
    () => semesters.map(cleanObject),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  return (
    <div className="page sp-grades">
      <PageToolbar
        title="Điểm số"
        subtitle="GPA, bảng điểm chi tiết và cảnh báo học vụ"
        query={q}
        onQuery={setQ}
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
          <div className="grid grid-3">
            <StatCard
              label="GPA tích lũy"
              value={num(latest.gpa_tich_luy).toFixed(2)}
              icon={<Award size={18} />}
              color={COLORS.primary}
              sub={`Xếp loại ${student.xep_loai_hoc_luc || "Chưa có"}`}
              spark={[...semesters].reverse().map((s) => num(s.gpa_tich_luy))}
            />
            <StatCard
              label="GPA học kỳ gần nhất"
              value={num(latest.gpa_hoc_ky).toFixed(2)}
              icon={<BookOpenCheck size={18} />}
              color={COLORS.teal}
              sub={
                latest.hoc_ky
                  ? `HK${latest.hoc_ky} · ${latest.nam_hoc}`
                  : "Chưa có dữ liệu"
              }
            />
            <StatCard
              label="Cảnh báo học vụ"
              value={warning.muc_canh_bao?.includes("Không") ? "Không" : "Có"}
              icon={<ShieldCheck size={18} />}
              color={
                warning.muc_canh_bao?.includes("Không")
                  ? COLORS.green
                  : COLORS.rose
              }
              sub={warning.khuyen_nghi || `${earned}/${total} tín chỉ`}
            />
          </div>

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

          <div className="sp-cols">
            <ChartCard title="Học lực & tốt nghiệp" subtitle={student.ho_ten}>
              <InfoList data={student} hide={["ho_ten"]} />
            </ChartCard>
            <ChartCard title="Dự đoán tốt nghiệp">
              <InfoList data={data.graduation} />
            </ChartCard>
            <ChartCard title="Cảnh báo học vụ">
              <InfoList data={data.warning} />
            </ChartCard>
          </div>

          <ChartCard
            title="Môn học yếu"
            subtitle="Các môn từng trượt"
            className="sp-grades-weak"
          >
            <GroupTable group={weak} empty="Không có môn học yếu" />
          </ChartCard>
          <ChartCard title="Bảng điểm chi tiết">
            <GroupTable
              group={grades}
              pageSize={15}
              empty={q ? "Không tìm thấy kết quả phù hợp" : undefined}
            />
          </ChartCard>
        </div>
      )}
    </div>
  );
}
