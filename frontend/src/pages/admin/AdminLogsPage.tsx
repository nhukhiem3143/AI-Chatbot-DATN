import { useState, useEffect } from "react";
import { Loader2, ScrollText, Clock } from "lucide-react";
import { adminService } from "../../services/adminService";
import "./AdminPage.css";

export default function AdminLogsPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminService
      .listLogs()
      .then((res) => {
        setLogs(res);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Nhật ký gọi API (Tools)</h1>
          <p>Lịch sử Bot gọi các API lấy dữ liệu sinh viên từ hệ thống.</p>
        </div>
      </div>

      <div className="card" style={{ padding: 20 }}>
        {loading ? (
          <div style={{ textAlign: "center", padding: 40 }}>
            <Loader2 className="spin" size={32} color="var(--primary)" />
          </div>
        ) : logs.length === 0 ? (
          <div className="empty">Chưa có nhật ký nào.</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            // Trong file AdminLogsPage.tsx, sửa lại phần render logs:
            {logs.map((log, idx) => (
              <div
                key={log.id || idx}
                style={{
                  display: "flex",
                  gap: 16,
                  borderBottom: "1px solid #f1f5f9",
                  paddingBottom: 16,
                }}
              >
                <div style={{ marginTop: 4 }}>
                  <ScrollText
                    size={20}
                    color={log.status === "SUCCESS" ? "#10b981" : "#ef4444"}
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      marginBottom: 4,
                    }}
                  >
                    <span
                      style={{
                        fontWeight: 600,
                        color:
                          log.status === "SUCCESS"
                            ? "var(--primary)"
                            : "var(--danger)",
                      }}
                    >
                      Gọi API: {log.tool_name}
                    </span>
                    <span
                      style={{
                        fontSize: 12,
                        color: "var(--text-muted)",
                        display: "flex",
                        alignItems: "center",
                        gap: 4,
                      }}
                    >
                      <Clock size={12} />{" "}
                      {log.created_at
                        ? new Date(log.created_at).toLocaleString("vi-VN")
                        : "Vừa xong"}
                    </span>
                  </div>
                  <div style={{ fontSize: 14, color: "var(--text)" }}>
                    Trạng thái:{" "}
                    <b
                      style={{
                        color:
                          log.status === "SUCCESS"
                            ? "var(--success)"
                            : "var(--danger)",
                      }}
                    >
                      {log.status}
                    </b>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
