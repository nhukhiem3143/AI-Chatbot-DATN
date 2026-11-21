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
import { useAiStats, useDashboard, useDocs } from "../../hooks/useAdmin";
import type { DashboardData } from "../../types";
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

// Thang điểm của trang Đánh giá (EvaluatePage). Đổi nếu bạn chấm theo thang khác.
const EVAL_MAX = 5;

const fmt1 = (n: number) => n.toFixed(1).replace(".", ",");

const routeClass = (r: string) =>
  r.startsWith("RAG")
    ? "rt-rag"
    : r.startsWith("Hybrid")
      ? "rt-hybrid"
      : "rt-direct";

function Empty({ children }: { children: string }) {
  return <div className="empty-note">{children}</div>;
}

/**
 * Toàn bộ số liệu trên trang này là DỮ LIỆU THẬT:
 *  - data-service  GET /admin/dashboard : hội thoại, tin nhắn, sinh viên, phản hồi, trạng thái DB/AI
 *  - ai-service    GET /api/admin/stats : route thực tế, độ trễ, RAG/SQL có dữ liệu, đánh giá của admin
 *  - data-service  GET /admin/documents : kho tài liệu RAG
 * Chưa có dữ liệu thì hiện trạng thái trống, không điền số giả.
 */
export default function AdminDashboard() {
  const { data, loading, error } = useDashboard();
  const { docs, loading: docsLoading } = useDocs();
  const [range, setRange] = useState<7 | 14 | 30>(14);
  const { stats, error: statsError, loading: statsLoading } = useAiStats(range);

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
    // uploadedAt dạng "dd/mm/yyyy" không parse được -> hiện chuỗi của tài liệu cuối
    if (!updated && docs.length) updated = docs[docs.length - 1].uploadedAt;
    return {
      total: docs.length,
      indexed: indexed.length,
      chunks,
      updated: updated || "—",
    };
  }, [docs]);

  // Thời gian phản hồi trung bình (có trọng số theo số lượt) trong khoảng đang chọn
  const avgSec = useMemo(() => {
    const labels = new Set(daily.map((d) => d.date));
    let sum = 0;
    let n = 0;
    for (const s of stats?.daily ?? []) {
      if (labels.has(s.date)) {
        sum += s.avgMs * s.count;
        n += s.count;
      }
    }
    return n ? sum / n / 1000 : 0;
  }, [daily, stats]);

  if (error) {
    return (
      <div className="page">
        <div className="page-loading">
          Không tải được số liệu Dashboard.
          <br />
          <small>{error}</small>
        </div>
      </div>
    );
  }

  if (loading || !data) {
    return (
      <div className="page">
        <div className="page-loading">Đang tải số liệu...</div>
      </div>
    );
  }

  // Các trường mở rộng do GET /admin/dashboard trả thêm (chưa có trong type DashboardData)
  const ext = data as DashboardData & {
    totalConversations?: number;
    totalStudentsUsed?: number;
    onlineCount?: number;
    feedbackCount?: number;
  };

  const totalQuestions = daily.reduce((s, d) => s + d.questions, 0);

  // Thang đo chất lượng: null = chưa có dữ liệu để tính
  const q = stats?.quality;
  const quality = [
    {
      label: "RAG tìm thấy ngữ cảnh",
      pct: q?.ragHitRate ?? null,
      text: q?.ragHitRate != null ? `${fmt1(q.ragHitRate)}%` : "",
    },
    {
      label: "SQL trả về dữ liệu",
      pct: q?.sqlOkRate ?? null,
      text: q?.sqlOkRate != null ? `${fmt1(q.sqlOkRate)}%` : "",
    },
    {
      label: "Xử lý không lỗi",
      pct: q?.successRate ?? null,
      text: q?.successRate != null ? `${fmt1(q.successRate)}%` : "",
    },
    {
      label: "Phản hồi hữu ích (người dùng)",
      pct: ext.feedbackCount ? data.helpfulRate : null,
      text: ext.feedbackCount
        ? `${data.helpfulRate}% · ${ext.feedbackCount} lượt`
        : "",
    },
    {
      label: "Điểm đánh giá của quản trị viên",
      pct: q?.evalAvg != null ? (q.evalAvg / EVAL_MAX) * 100 : null,
      text:
        q?.evalAvg != null
          ? `${fmt1(q.evalAvg)}/${EVAL_MAX} · ${q.evalCount} lượt`
          : "",
    },
  ];

  const routeTotal = (stats?.routes ?? []).reduce((s, r) => s + r.value, 0);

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
          label="Cuộc hội thoại"
          value={(ext.totalConversations ?? 0).toLocaleString("vi-VN")}
          icon={<MessageSquare size={18} />}
          color={COLORS.primary}
          sub="Tổng số từ trước đến nay"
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
          label="SV sử dụng"
          value={(ext.totalStudentsUsed ?? 0).toLocaleString("vi-VN")}
          icon={<Users size={18} />}
          color={COLORS.violet}
          sub={`${ext.onlineCount ?? data.online} đang online (15 phút)`}
        />
        <StatCard
          label="Phản hồi trung bình"
          value={avgSec > 0 ? `${fmt1(avgSec)}s` : "—"}
          icon={<Clock size={18} />}
          color={COLORS.amber}
          sub={
            avgSec > 0
              ? "Đến khi bot bắt đầu trả lời"
              : statsError
                ? "Không tải được từ AI Service"
                : "Chưa ghi nhận lượt hỏi nào"
          }
        />
      </div>

      {/* Hàng 2: câu hỏi theo thời gian + phân loại nguồn xử lý */}
      <div className="grid grid-main">
        <ChartCard
          title="Lượt câu hỏi theo ngày"
          subtitle="Tổng câu hỏi và số câu bot đã trả lời"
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
              <YAxis
                tick={axisTick}
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
              />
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
          subtitle={`Route thực tế đã chạy · ${range} ngày`}
        >
          {statsLoading ? (
            <Empty>Đang tải...</Empty>
          ) : statsError ? (
            <Empty>Không tải được thống kê từ AI Service</Empty>
          ) : routeTotal === 0 ? (
            <Empty>
              Chưa có lượt hỏi nào được ghi nhận. Số liệu sẽ xuất hiện khi sinh
              viên bắt đầu đặt câu hỏi.
            </Empty>
          ) : (
            <>
              <div className="donut-wrap">
                <ResponsiveContainer width="100%" height={190}>
                  <PieChart>
                    <Pie
                      data={stats!.routes}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={58}
                      outerRadius={84}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {stats!.routes.map((_, i) => (
                        <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(v: number) => `${v} lượt`}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="donut-center">
                  <b>{routeTotal}</b>
                  <small>lượt hỏi</small>
                </div>
              </div>
              <ul className="topic-list">
                {stats!.routes.map((t, i) => (
                  <li key={t.name}>
                    <i style={{ background: PALETTE[i % PALETTE.length] }} />
                    <span>{t.name}</span>
                    <b>{Math.round((t.value * 100) / routeTotal)}%</b>
                  </li>
                ))}
              </ul>
              <div className="demo-note-inline">
                Hybrid = có dữ liệu SQL của sinh viên kết hợp ngữ cảnh RAG.
              </div>
            </>
          )}
        </ChartCard>
      </div>

      {/* Hàng 3: chất lượng chatbot + thống kê dữ liệu RAG */}
      <div className="grid grid-main">
        <ChartCard
          title="Chất lượng Chatbot"
          subtitle="Đo từ log hệ thống, phản hồi người dùng và đánh giá của quản trị viên"
        >
          <div className="q-list">
            {quality.map((m) => (
              <div key={m.label} className="q-row">
                <div className="q-top">
                  <span>{m.label}</span>
                  <b>
                    {m.pct == null ? (
                      <small className="q-none">Chưa có dữ liệu</small>
                    ) : (
                      m.text
                    )}
                  </b>
                </div>
                <div className="q-bar">
                  <i style={{ width: `${m.pct ?? 0}%` }} />
                </div>
              </div>
            ))}
          </div>
          <div className="demo-note-inline">
            Các chỉ số này đo việc hệ thống xử lý được hay không, không phải độ
            chính xác của nội dung câu trả lời.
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
          <div className="sub-title">Chủ đề hỏi nhiều (theo intent)</div>
          {stats && stats.topics.length > 0 ? (
            <ul className="topic-list">
              {stats.topics.slice(0, 5).map((t, i) => (
                <li key={t.name}>
                  <i style={{ background: PALETTE[i % PALETTE.length] }} />
                  <span>{t.name}</span>
                  <b>{t.value}%</b>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>
              {statsError
                ? "Không tải được thống kê từ AI Service"
                : "Chưa có dữ liệu"}
            </Empty>
          )}
        </ChartCard>
      </div>

      {/* Hàng 4: trạng thái service + nhật ký gần đây */}
      <div className="grid grid-main">
        <ChartCard
          title="Trạng thái hệ thống"
          subtitle="Kết nối thật tới Database và AI Service"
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
                  <small>{s.latency} ms</small>
                </div>
              </div>
            ))}
          </div>
        </ChartCard>

        <ChartCard
          title="Hoạt động gần đây"
          subtitle="Câu hỏi mới nhất, route và độ trễ"
        >
          {statsLoading ? (
            <Empty>Đang tải...</Empty>
          ) : !stats || stats.recent.length === 0 ? (
            <Empty>
              {statsError
                ? "Không tải được thống kê từ AI Service"
                : "Chưa có câu hỏi nào được ghi nhận"}
            </Empty>
          ) : (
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
                  {stats.recent.map((r, i) => (
                    <tr key={i}>
                      <td>
                        {r.date} {r.time}
                      </td>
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
          )}
        </ChartCard>
      </div>
    </div>
  );
}
