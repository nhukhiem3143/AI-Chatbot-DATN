import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Award,
  Bell,
  BookOpenCheck,
  CalendarClock,
  MapPin,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import StatCard from "../../components/Charts/StatCard";
import ChartCard from "../../components/Charts/ChartCard";
import StatusBox from "../../components/Data/StatusBox";
import {
  COLORS,
  axisTick,
  tooltipStyle,
} from "../../components/Charts/chartTheme";
import { letterOf } from "../../utils/grade";
import { expandRows, num } from "../../utils/format";
import { useStudentGroup } from "../../hooks/useStudentGroup";
import "./StudentPortal.css";
import "./StudentOverview.css";

const scoreColor = (s: number) =>
  s >= 8.5
    ? COLORS.green
    : s >= 7
      ? COLORS.primary
      : s >= 5.5
        ? COLORS.amber
        : COLORS.rose;

/** Rút gọn tên môn để nhãn trục X không bị chồng lên nhau */
const shortName = (s?: string, max = 12) =>
  !s ? "" : s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;

/** Tổng quan cổng sinh viên — dùng 3 API nhóm: academic, schedule, profile */
export default function StudentOverview() {
  const { user } = useAuth();
  const academic = useStudentGroup("academic");
  const schedule = useStudentGroup("schedule");
  const profile = useStudentGroup("profile");

  // academic-group: { ma_sv, gpa:{student,semesters}, grades: {common, items}, warning, weakCourses, graduation }
  const a = academic.data;
  const gpaStudent = a?.gpa?.student || {};
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const semesters: any[] = a?.gpa?.semesters || [];
  const latestSem = semesters[0] || {}; // API sắp xếp học kỳ mới nhất trước
  const warning = a?.warning || {};

  // schedule-group: { ma_sv, danh_sach_mon_thi: [...] }
  // SỬA: Lấy trực tiếp từ danh_sach_mon_thi, không dùng expandRows nữa
  const exams = schedule.data?.danh_sach_mon_thi || [];

  // profile-group: { ma_sv, details, overview, statistics }
  const stats = profile.data?.statistics || {};
  const details = profile.data?.details || {};

  // ── Dữ liệu dẫn xuất ──────────────────────────────────────────────────────
  const earned = num(gpaStudent.tong_tin_chi_dat ?? stats.tong_tin_chi_dat);
  const total =
    num(gpaStudent.tin_chi_yeu_cau_tot_nghiep) ||
    num(details.tong_tin_chi) ||
    130;
  const currentGpa = num(latestSem.gpa_tich_luy);
  const semGpa = num(latestSem.gpa_hoc_ky);
  const pct = total > 0 ? Math.round((earned / total) * 100) : 0;

  // "Không" / "Bình thường" / chưa có dữ liệu => không bị cảnh báo
  const mucCb = String(warning.muc_canh_bao || "").toLowerCase();
  const isNoWarning =
    !mucCb || mucCb.includes("không") || mucCb.includes("bình thường");

  // grades: { common, items } -> expandRows hoạt động tốt
  const bars = expandRows(a?.grades).map((r: any) => ({
    name: shortName(r.ten_mon || r.ma_mon),
    full: r.ten_mon,
    score: num(r.diem_cuoi ?? r.diem_so ?? r.diem),
  }));

  const multiYear = new Set(semesters.map((s: any) => s.nam_hoc)).size > 1;
  const gpaTrend = [...semesters]
    .sort(
      (x: any, y: any) =>
        String(x.nam_hoc).localeCompare(String(y.nam_hoc)) ||
        num(x.hoc_ky) - num(y.hoc_ky),
    )
    .map((g: any) => ({
      term: multiYear ? `HK${g.hoc_ky} (${g.nam_hoc})` : `HK${g.hoc_ky}`,
      semester: num(g.gpa_hoc_ky),
      cumulative: num(g.gpa_tich_luy),
    }));

  const donutData = [
    { name: "Đã tích lũy", value: earned, color: COLORS.primary },
    { name: "Còn lại", value: Math.max(0, total - earned), color: "#e6ebf5" },
  ];

  const kpis = [
    {
      label: "GPA hiện tại",
      value: currentGpa.toFixed(2),
      icon: <Award size={18} />,
      color: COLORS.primary,
      sub: `Xếp loại ${gpaStudent.xep_loai_hoc_luc || "Chưa có"}`,
      spark: gpaTrend.map((g: any) => g.cumulative),
    },
    {
      label: "Tín chỉ tích lũy",
      value: `${earned}/${total}`,
      icon: <BookOpenCheck size={18} />,
      color: COLORS.teal,
      sub: `${pct}% chương trình`,
      spark: [12, 26, 38, 50, 62, earned],
    },
    {
      label: "Cảnh báo học vụ",
      value: isNoWarning ? "Không" : "Có",
      icon: <ShieldCheck size={18} />,
      color: isNoWarning ? COLORS.green : COLORS.rose,
      sub: warning.khuyen_nghi || "Kết quả học tập ổn định",
      spark: undefined,
    },
  ];

  return (
    <div className="page">
      {/* Welcome banner */}
      <div className="welcome-banner">
        <div>
          <h1>Xin chào, {user?.name} 👋</h1>
          <p>
            Chúc bạn một ngày học tập hiệu quả. Đây là tổng quan kết quả của
            bạn.
          </p>
        </div>
        <Link to="/student/chat" className="btn btn-primary">
          <Sparkles size={16} /> Hỏi trợ lý học vụ
        </Link>
      </div>

      {/* Trạng thái tải/lỗi của 3 nhóm */}
      <div className="sp-stack">
        <StatusBox
          loading={academic.loading}
          error={academic.error}
          hasData={!!a}
          label="học lực & điểm số"
          onRetry={academic.reload}
        />
        <StatusBox
          loading={schedule.loading}
          error={schedule.error}
          hasData={!!schedule.data}
          label="lịch thi"
          onRetry={schedule.reload}
        />
        <StatusBox
          loading={profile.loading}
          error={profile.error}
          hasData={!!profile.data}
          label="hồ sơ"
          onRetry={profile.reload}
        />
      </div>

      {/* 3 thẻ thống kê: thẻ đầy đủ (PC) / dải gọn 3 ô (mobile) */}
      {a && kpis.length > 0 && (
        <>
          <div className="grid grid-3">
            {kpis.map((k) => (
              <StatCard
                key={k.label}
                label={k.label}
                value={k.value}
                icon={k.icon}
                color={k.color}
                sub={k.sub}
                spark={k.spark}
              />
            ))}
          </div>
          <div className="sp-kpis">
            {kpis.map((k) => (
              <div
                className="sp-kpi"
                key={k.label}
                style={{ borderLeftColor: k.color }}
              >
                <span className="sp-kpi-label">{k.label}</span>
                <span className="sp-kpi-value">{k.value}</span>
                <span className="sp-kpi-sub">{k.sub}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Điểm môn + Lịch thi */}
      <div className="grid grid-main">
        {a && (
          <ChartCard
            title="Điểm các môn"
            subtitle={`GPA học kỳ ${semGpa.toFixed(2)} · ${stats.tong_tin_chi_dat || earned} tín chỉ`}
          >
            <ResponsiveContainer width="100%" height={250}>
              <BarChart
                data={bars}
                margin={{ top: 10, right: 8, left: -22, bottom: 0 }}
              >
                <CartesianGrid stroke={COLORS.grid} vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ ...axisTick, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  interval={0}
                  angle={-35}
                  textAnchor="end"
                  height={70}
                />
                <YAxis
                  domain={[0, 10]}
                  ticks={[0, 2, 4, 6, 8, 10]}
                  tick={axisTick}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  cursor={{ fill: "rgba(47,91,234,.06)" }}
                  labelFormatter={(_, p) => p?.[0]?.payload?.full}
                  formatter={(v: number) => [`${v} (${letterOf(v)})`, "Điểm"]}
                />
                <Bar dataKey="score" radius={[6, 6, 0, 0]}>
                  {bars.map((b: any, i: number) => (
                    <Cell key={`${b.full}-${i}`} fill={scoreColor(b.score)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        <ChartCard title="Lịch thi sắp tới" subtitle="Nhớ mang thẻ sinh viên">
          <div className="exam-list">
            {exams.length === 0 ? (
              <p className="exam-empty">Không có lịch thi sắp tới</p>
            ) : (
              exams.slice(0, 3).map((e: any, i: number) => (
                <div
                  key={`${e.ten_mon}-${e.ngay_thi}-${i}`}
                  className="exam-item"
                >
                  <span className="exam-date">
                    <b>{e.ngay_thi?.slice(8, 10)}</b>
                    <small>Th{e.ngay_thi?.slice(5, 7)}</small>
                  </span>
                  <div>
                    <b>{e.ten_mon}</b>
                    <small>
                      <CalendarClock size={12} /> {e.gio_bat_dau?.slice(0, 5)} ·{" "}
                      <MapPin size={12} /> {e.phong_thi}
                    </small>
                  </div>
                </div>
              ))
            )}
          </div>
          <Link to="/student/exams" className="exam-more">
            Xem toàn bộ lịch thi →
          </Link>
        </ChartCard>
      </div>

      {/* Xu hướng GPA + Donut tiến độ */}
      {a && (
        <div className="grid grid-3-wide">
          <ChartCard
            title="Xu hướng GPA"
            subtitle="Theo từng học kỳ"
            className="span-2"
          >
            <ResponsiveContainer width="100%" height={220}>
              <LineChart
                data={gpaTrend}
                margin={{ top: 10, right: 8, left: -22, bottom: 0 }}
              >
                <CartesianGrid stroke={COLORS.grid} vertical={false} />
                <XAxis
                  dataKey="term"
                  tick={axisTick}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  domain={[0, 4]}
                  tick={axisTick}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Line
                  type="monotone"
                  dataKey="semester"
                  name="GPA học kỳ"
                  stroke={COLORS.violet}
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
                <Line
                  type="monotone"
                  dataKey="cumulative"
                  name="GPA tích lũy"
                  stroke={COLORS.primary}
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
              </LineChart>
            </ResponsiveContainer>
            <div className="legend">
              <span>
                <i style={{ background: COLORS.violet }} /> GPA học kỳ
              </span>
              <span>
                <i style={{ background: COLORS.primary }} /> GPA tích lũy
              </span>
            </div>
          </ChartCard>

          <ChartCard title="Tiến độ chương trình">
            <div className="donut-wrap">
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={donutData}
                    dataKey="value"
                    innerRadius={60}
                    outerRadius={84}
                    startAngle={90}
                    endAngle={-270}
                    stroke="none"
                  >
                    {donutData.map((p: any) => (
                      <Cell key={p.name} fill={p.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(v: number) => `${v} tín chỉ`}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="donut-center">
                <b>{pct}%</b>
                <small>hoàn thành</small>
              </div>
            </div>
          </ChartCard>
        </div>
      )}

      {/* Thông báo */}
      <section className="card">
        <div className="chart-head">
          <div>
            <h3>Thông báo mới</h3>
            <p>Từ nhà trường và phòng đào tạo</p>
          </div>
        </div>
        <div className="notice-list">
          <div className="notice notice-info">
            <span className="notice-ico">
              <Bell size={16} />
            </span>
            <div>
              <b>Chưa có thông báo mới</b>
              <p>Hiện tại bạn không có thông báo nào từ nhà trường.</p>
            </div>
            <small>Vừa xong</small>
          </div>
        </div>
      </section>
    </div>
  );
}
