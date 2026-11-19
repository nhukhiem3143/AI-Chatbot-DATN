import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  Clock,
  Database,
  FileText,
  MessageSquare,
  Users,
} from "lucide-react";
import { useDashboard, useDocs } from "../../hooks/useAdmin";
import StatCard from "../../components/Charts/StatCard";
import ChartCard from "../../components/Charts/ChartCard";
import {
  COLORS,
  PALETTE,
  axisTick,
  tooltipStyle,
} from "../../components/Charts/chartTheme";
import "./AdminPage.css";

const statusText = {
  ok: "Hoạt động",
  warn: "Chậm",
  down: "Gián đoạn",
} as const;

/**
 * ===== SỐ LIỆU MINH HỌA (DEMO) =====
 * Những mục này CHƯA có API thật. Khi backend sẵn sàng, thay bằng dữ liệu từ useDashboard().
 *  - conversations / students : đếm từ bảng hội thoại, người dùng
 *  - routes   : đếm theo route THỰC TẾ đã chạy (rag / sql / hybrid / direct), không dùng intent dự đoán
 *  - quality  : kết quả chạy bộ test (không suy ra từ HTTP 200)
 *  - recent   : nhật ký các câu hỏi gần nhất (KHÔNG hiển thị dữ liệu cá nhân)
 */
const DEMO = {
  conversations: { value: 1248, delta: 12.5 },
  students: { value: 436, delta: 8.4 },
  routes: [
    { name: "RAG", value: 46 },
    { name: "SQL", value: 31 },
    { name: "Hybrid (RAG + SQL)", value: 15 },
    { name: "Trực tiếp / LLM", value: 8 },
  ],
  quality: [
    { label: "Test case đạt", value: 92.5, text: "92,5%" },
    { label: "Truy xuất RAG đúng", value: 96.1, text: "96,1%" },
    { label: "Đối chiếu SQL đạt", value: 98.2, text: "98,2%" },
    { label: "Đánh giá người dùng", value: 84, text: "4,2/5" },
  ],
  recent: [
    {
      time: "02:31",
      q: "Điều kiện tốt nghiệp là gì?",
      route: "RAG",
      ms: 1420,
      ok: true,
    },
    {
      time: "02:28",
      q: "Điểm kỳ này của tôi",
      route: "SQL",
      ms: 980,
      ok: true,
    },
    {
      time: "02:24",
      q: "Học lại môn đã đạt có được không?",
      route: "Hybrid",
      ms: 2310,
      ok: true,
    },
    { time: "02:19", q: "Bạn là ai", route: "Trực tiếp", ms: 640, ok: true },
    {
      time: "02:11",
      q: "Lịch thi cuối kỳ khoa CNTT",
      route: "SQL",
      ms: 3120,
      ok: false,
    },
  ],
};

const routeClass = (r: string) =>
  r === "RAG"
    ? "rt-rag"
    : r === "SQL"
      ? "rt-sql"
      : r === "Hybrid"
        ? "rt-hybrid"
        : "rt-direct";

const Demo = () => <span className="demo-tag">Demo</span>;

export default function AdminDashboard() {
  const { data, loading } = useDashboard();
  const { docs, loading: docsLoading } = useDocs();
  const [range, setRange] = useState<7 | 14 | 30>(14);

  const daily = useMemo(
    () => (data ? data.daily.slice(-range) : []),
    [data, range],
  );

  // Thống kê RAG: số liệu THẬT từ GET /admin/documents
  const ragStats = useMemo(() => {
    const indexed = docs.filter((d) => d.status === "indexed");
    const chunks = indexed.reduce((s, d) => s + (d.chunks || 0), 0);
    let updated = "";
    let lastT = -Infinity;
    for (const d of docs) {
      const t = Date.parse(d.uploadedAt);
      if (!Number.isNaN(t) && t > lastT) {
        lastT = t;
        updated = new Date(t).toLocaleString("vi-VN");
      }
    }
    // uploadedAt không parse được (vd "19/11/2026") -> hiện nguyên chuỗi của tài liệu cuối
    if (!updated && docs.length) updated = docs[docs.length - 1].uploadedAt;
    return {
      total: docs.length,
      indexed: indexed.length,
      chunks,
      updated: updated || "—",
    };
  }, [docs]);

  if (loading || !data) {
    return (
      <div className="page">
        <div className="page-loading">Đang tải số liệu...</div>
      </div>
    );
  }

  const totalQuestions = daily.reduce((s, d) => s + d.questions, 0);
  const avgSec = daily.length
    ? daily.reduce((s, d) => s + d.avgMs, 0) / daily.length / 1000
    : 0;
  const avgText = avgSec.toFixed(1).replace(".", ",");

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Dashboard</h1>
          <p>Tổng quan hệ thống Chatbot tư vấn học tập</p>
        </div>
        <div className="seg">
          <button
            className={range === 7 ? "on" : ""}
            onClick={() => setRange(7)}
          >
            7 ngày
          </button>
          <button
            className={range === 14 ? "on" : ""}
            onClick={() => setRange(14)}
          >
            14 ngày
          </button>
          <button
            className={range === 30 ? "on" : ""}
            onClick={() => setRange(30)}
          >
            30 ngày
          </button>
        </div>
      </div>

      {/* Hàng 1: 4 thẻ tổng quan */}
      <div className="grid grid-4">
        <StatCard
          label="Cuộc hội thoại (demo)"
          value={DEMO.conversations.value.toLocaleString("vi-VN")}
          icon={<MessageSquare size={18} />}
          color={COLORS.primary}
          delta={DEMO.conversations.delta}
          spark={[40, 55, 48, 70, 66, 90, 100]}
        />
        <StatCard
          label="Tổng câu hỏi"
          value={totalQuestions.toLocaleString("vi-VN")}
          icon={<Activity size={18} />}
          color={COLORS.teal}
          sub={`Trong ${range} ngày gần nhất`}
          spark={daily.map((d) => d.questions)}
        />
        <StatCard
          label="SV sử dụng (demo)"
          value={DEMO.students.value.toLocaleString("vi-VN")}
          icon={<Users size={18} />}
          color={COLORS.violet}
          delta={DEMO.students.delta}
          spark={[30, 36, 34, 45, 50, 58, 62]}
        />
        <StatCard
          label="Phản hồi trung bình"
          value={`${avgText}s`}
          icon={<Clock size={18} />}
          color={COLORS.amber}
          sub={`Trung bình ${range} ngày`}
          spark={daily.map((d) => d.avgMs)}
        />
      </div>

      {/* Hàng 2: câu hỏi theo thời gian + phân loại nguồn xử lý */}
      <div className="grid grid-main">
        <ChartCard
          title="Lượt câu hỏi theo ngày"
          subtitle="Tổng câu hỏi và phần bot tự trả lời"
        >
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart
              data={daily}
              margin={{ top: 10, right: 8, left: -12, bottom: 0 }}
            >
              <defs>
                <linearGradient id="gQ" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor={COLORS.primary}
                    stopOpacity={0.35}
                  />
                  <stop
                    offset="100%"
                    stopColor={COLORS.primary}
                    stopOpacity={0.02}
                  />
                </linearGradient>
                <linearGradient id="gB" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={COLORS.teal} stopOpacity={0.4} />
                  <stop
                    offset="100%"
                    stopColor={COLORS.teal}
                    stopOpacity={0.02}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={COLORS.grid} vertical={false} />
              <XAxis
                dataKey="date"
                tick={axisTick}
                tickLine={false}
                axisLine={false}
              />
              <YAxis tick={axisTick} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Area
                type="monotone"
                dataKey="questions"
                name="Tổng câu hỏi"
                stroke={COLORS.primary}
                strokeWidth={2.5}
                fill="url(#gQ)"
              />
              <Area
                type="monotone"
                dataKey="botAnswered"
                name="Bot trả lời"
                stroke={COLORS.teal}
                strokeWidth={2.5}
                fill="url(#gB)"
              />
            </AreaChart>
          </ResponsiveContainer>
          <div className="legend">
            <span>
              <i style={{ background: COLORS.primary }} /> Tổng câu hỏi
            </span>
            <span>
              <i style={{ background: COLORS.teal }} /> Bot trả lời
            </span>
          </div>
        </ChartCard>

        <ChartCard
          title="Phân loại nguồn xử lý"
          subtitle="Theo route thực tế đã chạy"
        >
          <div className="donut-wrap">
            <ResponsiveContainer width="100%" height={190}>
              <PieChart>
                <Pie
                  data={DEMO.routes}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={58}
                  outerRadius={84}
                  paddingAngle={3}
                  stroke="none"
                >
                  {DEMO.routes.map((_, i) => (
                    <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v: number) => `${v}%`}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="donut-center">
              <b>{DEMO.routes.length}</b>
              <small>nhóm</small>
            </div>
          </div>
          <ul className="topic-list">
            {DEMO.routes.map((t, i) => (
              <li key={t.name}>
                <i style={{ background: PALETTE[i % PALETTE.length] }} />
                <span>{t.name}</span>
                <b>{t.value}%</b>
              </li>
            ))}
          </ul>
          <div className="demo-note-inline">
            <Demo /> Số liệu minh họa
          </div>
        </ChartCard>
      </div>

      {/* Hàng 3: chất lượng chatbot + thống kê dữ liệu RAG */}
      <div className="grid grid-main">
        <ChartCard
          title="Chất lượng Chatbot"
          subtitle="Kết quả chạy bộ kiểm thử và đánh giá người dùng"
        >
          <div className="q-list">
            {DEMO.quality.map((m) => (
              <div key={m.label} className="q-row">
                <div className="q-top">
                  <span>{m.label}</span>
                  <b>{m.text}</b>
                </div>
                <div className="q-bar">
                  <i style={{ width: `${m.value}%` }} />
                </div>
              </div>
            ))}
          </div>
          <div className="demo-note-inline">
            <Demo /> Số liệu minh họa. Chỉ hiển thị thật khi đã có bộ test đánh
            giá
          </div>
        </ChartCard>

        <ChartCard
          title="Thống kê dữ liệu RAG"
          subtitle="Kho tài liệu và chủ đề được hỏi nhiều"
        >
          <div className="rag-stats">
            <div>
              <FileText size={16} />
              <b>{docsLoading ? "…" : ragStats.total}</b>
              <small>Tài liệu ({ragStats.indexed} đã index)</small>
            </div>
            <div>
              <Database size={16} />
              <b>
                {docsLoading ? "…" : ragStats.chunks.toLocaleString("vi-VN")}
              </b>
              <small>Chunk đã index</small>
            </div>
            <div>
              <Clock size={16} />
              <b className="rag-date">{docsLoading ? "…" : ragStats.updated}</b>
              <small>Tải lên gần nhất</small>
            </div>
          </div>
          <div className="sub-title">Chủ đề hỏi nhiều</div>
          <ul className="topic-list">
            {data.topics.slice(0, 5).map((t, i) => (
              <li key={t.name}>
                <i style={{ background: PALETTE[i % PALETTE.length] }} />
                <span>{t.name}</span>
                <b>{t.value}%</b>
              </li>
            ))}
          </ul>
        </ChartCard>
      </div>

      {/* Hàng 4: trạng thái service + nhật ký gần đây */}
      <div className="grid grid-main">
        <ChartCard
          title="Trạng thái hệ thống"
          subtitle="AI Service, RAG / ChromaDB, SQL, Redis"
        >
          <div className="svc-list">
            {data.services.map((s) => (
              <div key={s.name} className="svc">
                <span className={`svc-dot ${s.status}`} />
                <div className="svc-main">
                  <b>
                    <Activity size={13} /> {s.name}
                  </b>
                  <small>{s.note}</small>
                </div>
                <div className="svc-meta">
                  <span
                    className={`badge badge-${s.status === "ok" ? "green" : s.status === "warn" ? "amber" : "rose"}`}
                  >
                    {statusText[s.status]}
                  </span>
                  <small>
                    {s.latency} ms · {s.uptime}%
                  </small>
                </div>
              </div>
            ))}
          </div>
        </ChartCard>

        <ChartCard
          title="Hoạt động gần đây"
          subtitle="Câu hỏi mới nhất, route và độ trễ"
        >
          <div className="log-wrap">
            <table className="log-table">
              <thead>
                <tr>
                  <th>Giờ</th>
                  <th>Câu hỏi</th>
                  <th>Route</th>
                  <th>Độ trễ</th>
                  <th>KQ</th>
                </tr>
              </thead>
              <tbody>
                {DEMO.recent.map((r, i) => (
                  <tr key={i}>
                    <td>{r.time}</td>
                    <td className="log-q" title={r.q}>
                      {r.q}
                    </td>
                    <td>
                      <span className={`route-badge ${routeClass(r.route)}`}>
                        {r.route}
                      </span>
                    </td>
                    <td>{r.ms} ms</td>
                    <td>
                      <span
                        className={`badge badge-${r.ok ? "green" : "rose"}`}
                      >
                        {r.ok ? "Tốt" : "Lỗi"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="demo-note-inline">
            <Demo /> Số liệu minh họa. Không hiển thị dữ liệu cá nhân của sinh
            viên
          </div>
        </ChartCard>
      </div>
    </div>
  );
}
