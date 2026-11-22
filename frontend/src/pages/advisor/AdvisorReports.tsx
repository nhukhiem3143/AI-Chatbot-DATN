import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  BookX,
  GraduationCap,
  Inbox,
  Users,
} from "lucide-react";
import { tooltipStyle } from "../../components/Charts/chartTheme";
import {
  advisorApi,
  type AdvisorReport,
} from "../../services/advisorInboxService";
import "./AdvisorPages.css";

export default function AdvisorReports() {
  const [data, setData] = useState<AdvisorReport | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    advisorApi
      .report()
      .then(setData)
      .catch((e) =>
        setError(e instanceof Error ? e.message : "Không tải được báo cáo"),
      );
  }, []);

  if (error)
    return (
      <div className="apage">
        <div className="apage-error">{error}</div>
      </div>
    );
  if (!data)
    return (
      <div className="apage">
        <div className="apage-empty">Đang tải báo cáo...</div>
      </div>
    );

  const { totals, chat, feedback } = data;
  const fbTotal = feedback.up + feedback.down;
  const stats = [
    {
      icon: Users,
      label: "Sinh viên phụ trách",
      value: totals.students,
      tone: "blue",
    },
    {
      icon: GraduationCap,
      label: "GPA trung bình",
      value: totals.avgGpa ?? "—",
      tone: "blue",
    },
    {
      icon: AlertTriangle,
      label: "Cảnh báo học vụ",
      value: totals.warning,
      tone: "rose",
    },
    {
      icon: BookX,
      label: "Sinh viên có môn nợ",
      value: totals.withDebts,
      tone: "amber",
    },
    {
      icon: Inbox,
      label: "Tin nhắn chưa đọc",
      value: totals.unread,
      tone: "amber",
    },
  ];

  return (
    <div className="apage">
      <div className="apage-head">
        <div>
          <h2>Báo cáo</h2>
          <small>Tổng hợp từ dữ liệu sinh viên và hộp thư của bạn</small>
        </div>
      </div>

      <div className="astat-grid">
        {stats.map((s) => (
          <div key={s.label} className={`astat astat-${s.tone}`}>
            <s.icon size={20} />
            <div>
              <b>{s.value}</b>
              <small>{s.label}</small>
            </div>
          </div>
        ))}
      </div>

      <div className="agrid-2">
        <div className="acard">
          <h3>Phân bố GPA tích lũy</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart
              data={data.gpaBuckets}
              margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(v: number) => [v, "Sinh viên"]}
              />
              <Bar
                dataKey="value"
                fill="var(--primary)"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="acard">
          <h3>Trao đổi với sinh viên</h3>
          <div className="abars">
            {(
              [
                ["Chưa đọc", chat.unread, "var(--rose)"],
                ["Câu hỏi chuyển tiếp", chat.forwarded, "var(--amber)"],
                ["Tin nhắn 7 ngày", chat.week, "var(--primary)"],
              ] as const
            ).map(([label, n, color]) => {
              const max = Math.max(chat.unread, chat.forwarded, chat.week, 1);
              return (
                <div key={label} className="abar">
                  <span>{label}</span>
                  <div>
                    <i
                      style={{
                        width: `${(n / max) * 100}%`,
                        background: color,
                      }}
                    />
                  </div>
                  <b>{n}</b>
                </div>
              );
            })}
          </div>
          <div className="afeedback">
            <b>Đánh giá câu trả lời của bot</b>
            <small>
              {fbTotal === 0
                ? "Chưa có đánh giá nào"
                : `👍 ${feedback.up} hữu ích · 👎 ${feedback.down} chưa tốt (${Math.round((feedback.up / fbTotal) * 100)}% hài lòng)`}
            </small>
          </div>
        </div>
      </div>

      <div className="agrid-2">
        <div className="acard">
          <h3>Theo lớp</h3>
          <table className="atable atable-sm">
            <thead>
              <tr>
                <th>Lớp</th>
                <th>Sĩ số</th>
                <th>GPA TB</th>
                <th>Cảnh báo</th>
              </tr>
            </thead>
            <tbody>
              {data.byClass.length === 0 && (
                <tr>
                  <td colSpan={4} className="atable-empty">
                    Chưa có dữ liệu
                  </td>
                </tr>
              )}
              {data.byClass.map((c) => (
                <tr key={c.lop}>
                  <td>{c.lop}</td>
                  <td>{c.students}</td>
                  <td>{c.avgGpa ?? "—"}</td>
                  <td>
                    {c.warning > 0 ? (
                      <span className="badge badge-rose">{c.warning}</span>
                    ) : (
                      0
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="acard">
          <h3>Sinh viên cần chú ý</h3>
          <table className="atable atable-sm">
            <thead>
              <tr>
                <th>Sinh viên</th>
                <th>Lớp</th>
                <th>GPA</th>
                <th>Môn nợ</th>
              </tr>
            </thead>
            <tbody>
              {data.atRisk.length === 0 && (
                <tr>
                  <td colSpan={4} className="atable-empty">
                    Không có sinh viên rủi ro
                  </td>
                </tr>
              )}
              {data.atRisk.map((s) => (
                <tr key={s.maSv}>
                  <td>
                    <b>{s.hoTen}</b>
                    <br />
                    <small>{s.maSv}</small>
                  </td>
                  <td>{s.maLop ?? "—"}</td>
                  <td className={s.gpa < 2 ? "txt-rose" : ""}>
                    {s.gpa.toFixed(2)}
                  </td>
                  <td>{s.debts}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
