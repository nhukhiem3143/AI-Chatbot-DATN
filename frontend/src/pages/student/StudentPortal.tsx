import { useEffect, useState } from "react";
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
  Loader2,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { apiClient } from "../../services/apiClient";
import StatCard from "../../components/Charts/StatCard";
import ChartCard from "../../components/Charts/ChartCard";
import {
  COLORS,
  axisTick,
  tooltipStyle,
} from "../../components/Charts/chartTheme";
import { letterOf } from "../../utils/grade";
import "./StudentPortal.css";
import "../admin/AdminPage.css";

const scoreColor = (s: number) =>
  s >= 8.5
    ? COLORS.green
    : s >= 7
      ? COLORS.primary
      : s >= 5.5
        ? COLORS.amber
        : COLORS.rose;

// Backend trả số dạng chuỗi ("1.86") -> ép về number để dùng toFixed / vẽ biểu đồ
const num = (v: any) => Number(v) || 0;

// API nhóm gom phần không đổi lên "common", mỗi dòng trong "items" chỉ giữ phần thay đổi.
// Ghép lại thành mảng dòng đầy đủ: { ...common, ...item }. Nếu là mảng thuần thì giữ nguyên.
const expandRows = (g: any): any[] =>
  Array.isArray(g)
    ? g
    : (g?.items || []).map((i: any) => ({ ...(g.common || {}), ...i }));

export default function StudentPortal() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [data, setData] = useState<any>({
    academic: null,
    schedule: null,
    profile: null,
  });

  useEffect(() => {
    if (!user?.studentId) return;

    const fetchData = async () => {
      setLoading(true);
      setError("");
      try {
        const [academicRes, scheduleRes, profileRes] = await Promise.all([
          apiClient.get<any>(
            `/chatbot/student/${user.studentId}/academic-group`,
          ),
          apiClient.get<any>(
            `/chatbot/student/${user.studentId}/schedule-group`,
          ),
          apiClient.get<any>(
            `/chatbot/student/${user.studentId}/profile-group`,
          ),
        ]);

        // BÓC TÁCH ĐÚNG PHẦN data TỪ RESPONSE
        setData({
          academic: academicRes.data,
          schedule: scheduleRes.data,
          profile: profileRes.data,
        });
      } catch (err: any) {
        console.error("Lỗi tải dữ liệu dashboard:", err);
        setError(err.message || "Không thể tải dữ liệu");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user?.studentId]);

  if (loading) {
    return (
      <div
        className="page"
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: "60vh",
        }}
      >
        <Loader2 className="animate-spin" size={32} color={COLORS.primary} />
        <span style={{ marginLeft: 12 }}>Đang tải dữ liệu...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div
        className="page"
        style={{ padding: 40, textAlign: "center", color: "red" }}
      >
        <p>{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="btn btn-outline"
        >
          Thử lại
        </button>
      </div>
    );
  }

  // ── academic-group: { ma_sv, gpa: { student, semesters }, grades, warning, ... }
  const gpaStudent = data.academic?.gpa?.student || {};
  const semesters: any[] = data.academic?.gpa?.semesters || [];
  const latestSem = semesters[0] || {}; // API sắp xếp mới nhất trước
  const warning = data.academic?.warning || {};
  const gradeRows = expandRows(data.academic?.grades);

  // ── schedule-group: { ma_sv, common, items }
  const exams = expandRows(data.schedule);

  // ── profile-group: { ma_sv, details, overview, statistics }
  const stats = data.profile?.statistics || {};
  const details = data.profile?.details || {};

  const earned = num(gpaStudent.tong_tin_chi_dat ?? stats.tong_tin_chi_dat);
  const total =
    num(gpaStudent.tin_chi_yeu_cau_tot_nghiep) ||
    num(details.tong_tin_chi) ||
    130;
  const currentGpa = num(latestSem.gpa_tich_luy);
  const semGpa = num(latestSem.gpa_hoc_ky);

  const bars = gradeRows.map((r: any) => ({
    name: r.ten_mon?.split(" ").slice(0, 3).join(" ") || r.ma_mon,
    full: r.ten_mon,
    score: num(r.diem_cuoi ?? r.diem_so ?? r.diem),
  }));

  const multiYear = new Set(semesters.map((s: any) => s.nam_hoc)).size > 1;
  const gpaTrend = [...semesters]
    .sort(
      (a: any, b: any) =>
        String(a.nam_hoc).localeCompare(String(b.nam_hoc)) ||
        num(a.hoc_ky) - num(b.hoc_ky),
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

  return (
    <div className="page">
      <div className="welcome-banner">
        <div>
          <h1>Xin chào, {user?.name} 👋</h1>
          <p>
            Chúc bạn một ngày học tập hiệu quả. Đây là tổng quan kết quả của
            bạn.
          </p>
        </div>
        <Link to="/student/chat" className="btn btn-white">
          <Sparkles size={16} /> Hỏi trợ lý học vụ
        </Link>
      </div>

      <div className="grid grid-3">
        <StatCard
          label="GPA hiện tại"
          value={currentGpa.toFixed(2)}
          icon={<Award size={18} />}
          color={COLORS.primary}
          sub={`Xếp loại ${gpaStudent.xep_loai_hoc_luc || "Chưa có"}`}
          spark={gpaTrend.map((g: any) => g.cumulative)}
        />
        <StatCard
          label="Tín chỉ tích lũy"
          value={`${earned}/${total}`}
          icon={<BookOpenCheck size={18} />}
          color={COLORS.teal}
          sub={`${Math.round((earned / total) * 100)}% chương trình đào tạo`}
          spark={[12, 26, 38, 50, 62, earned]}
        />
        <StatCard
          label="Cảnh báo học vụ"
          value={warning.muc_canh_bao?.includes("Không") ? "Không" : "Có"}
          icon={<ShieldCheck size={18} />}
          color={
            warning.muc_canh_bao?.includes("Không") ? COLORS.green : COLORS.rose
          }
          sub={warning.khuyen_nghi || "Kết quả học tập ổn định"}
        />
      </div>

      <div className="grid grid-main">
        <ChartCard
          title="Điểm học kỳ gần nhất"
          subtitle={`GPA học kỳ ${semGpa.toFixed(2)} · ${stats.tong_tin_chi_dat || 0} tín chỉ`}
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
              />
              <YAxis
                domain={[0, 10]}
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

        <ChartCard title="Lịch thi sắp tới" subtitle="Nhớ mang thẻ sinh viên">
          <div className="exam-list">
            {exams.length === 0 ? (
              <p style={{ padding: 20, textAlign: "center", color: "#888" }}>
                Không có lịch thi sắp tới
              </p>
            ) : (
              exams.slice(0, 3).map((e: any) => (
                <div key={e.ten_mon + e.ngay_thi} className="exam-item">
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
        </ChartCard>
      </div>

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
              <b>{Math.round((earned / total) * 100)}%</b>
              <small>hoàn thành</small>
            </div>
          </div>
        </ChartCard>
      </div>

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
