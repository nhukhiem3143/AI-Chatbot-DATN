import { useState } from "react";
import {
  Loader2,
  Database,
  Play,
  ExternalLink,
  Copy,
  Check,
  GitMerge,
} from "lucide-react";
import { adminService } from "../../services/adminService";
import type { SqlTestResponse } from "../../types";
import "./AdminPage.css";

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };
  return (
    <button
      onClick={handleCopy}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        padding: "6px 12px",
        borderRadius: 6,
        border: "1px solid #cbd5e1",
        backgroundColor: copied ? "#dcfce7" : "white",
        color: copied ? "#166534" : "#475569",
        fontSize: 13,
        cursor: "pointer",
      }}
    >
      {copied ? <Check size={14} /> : <Copy size={14} />}{" "}
      {copied ? "Đã copy" : "Copy JSON"}
    </button>
  );
}

export default function TestSqlPage() {
  const [question, setQuestion] = useState("");
  const [maSv, setMaSv] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SqlTestResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;

    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await adminService.testSql(question, maSv);
      setResult(res);
    } catch (err: any) {
      setError(err?.message || "Có lỗi xảy ra khi gọi API");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Kiểm thử Routing & Data API</h1>
          <p>
            Nhập câu hỏi để xem hệ thống phân tích Intent và quyết định gọi API
            nào.
          </p>
        </div>
      </div>

      <div className="card" style={{ padding: 20, marginBottom: 20 }}>
        <form
          onSubmit={handleSearch}
          style={{ display: "flex", flexDirection: "column", gap: 16 }}
        >
          <div style={{ display: "flex", gap: 12 }}>
            <div style={{ flex: 1 }}>
              <label
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  marginBottom: 4,
                  display: "block",
                }}
              >
                Câu hỏi của người dùng
              </label>
              <input
                type="text"
                className="form-control"
                placeholder="VD: Điểm môn Toán của em bao nhiêu?"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
              />
            </div>
            <div style={{ width: 250 }}>
              <label
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  marginBottom: 4,
                  display: "block",
                }}
              >
                Mã sinh viên (Giả lập đăng nhập)
              </label>
              <input
                type="text"
                className="form-control"
                placeholder="Để trống nếu test khách"
                value={maSv}
                onChange={(e) => setMaSv(e.target.value)}
              />
            </div>
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading || !question.trim()}
            style={{ alignSelf: "flex-start" }}
          >
            {loading ? (
              <Loader2 size={16} className="spin" />
            ) : (
              <Play size={16} />
            )}
            {loading ? "Đang phân tích..." : "Chạy thử"}
          </button>
        </form>
        {error && (
          <div className="alert alert-error" style={{ marginTop: 16 }}>
            {error}
          </div>
        )}
      </div>

      {result && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* KẾT QUẢ PHÂN TÍCH INTENT */}
          <div
            className="card"
            style={{ padding: 20, borderLeft: "4px solid #8b5cf6" }}
          >
            <h3
              style={{
                margin: "0 0 16px 0",
                display: "flex",
                alignItems: "center",
                gap: 8,
                color: "#8b5cf6",
              }}
            >
              <GitMerge size={20} /> 1. Hệ thống phân tích câu hỏi
            </h3>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                gap: 16,
              }}
            >
              <div
                style={{
                  background: "#f8fafc",
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid #e2e8f0",
                }}
              >
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  Intent (Ý định)
                </div>
                <div style={{ fontWeight: 600, fontSize: 16 }}>
                  {result.route_info?.intent || "Không xác định"}
                </div>
              </div>
              <div
                style={{
                  background: "#f8fafc",
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid #e2e8f0",
                }}
              >
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  Action (Hành động)
                </div>
                <div style={{ fontWeight: 600, fontSize: 16 }}>
                  {result.route_info?.action || "Không xác định"}
                </div>
              </div>
              <div
                style={{
                  background: "#f8fafc",
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid #e2e8f0",
                }}
              >
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  API Group
                </div>
                <div
                  style={{
                    fontWeight: 600,
                    fontSize: 16,
                    color: "var(--primary)",
                  }}
                >
                  {result.route_info?.api_group || "Không gọi API"}
                </div>
              </div>
            </div>
          </div>

          {/* API ĐƯỢC GỌI */}
          <div
            className="card"
            style={{
              padding: 16,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              background: "#f8fafc",
              borderLeft: "4px solid var(--primary)",
            }}
          >
            <div>
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: "var(--text-muted)",
                  marginBottom: 4,
                }}
              >
                2. Đường dẫn API thực tế hệ thống gọi (Node.js):
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontFamily: "monospace",
                  color: "var(--primary)",
                }}
              >
                <ExternalLink size={16} /> {result.api_url}
              </div>
            </div>
            <span className="badge badge-blue">
              Thời gian: {result.execution_time_ms} ms
            </span>
          </div>

          {/* DATA JSON */}
          {result.data ? (
            <div className="card" style={{ padding: 0, overflow: "hidden" }}>
              <div
                style={{
                  background: "#1e293b",
                  color: "#e2e8f0",
                  padding: "12px 16px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    fontWeight: 600,
                  }}
                >
                  <Database size={18} /> 3. Dữ liệu JSON trả về (Dùng để nhồi
                  vào Prompt cho LLM)
                </div>
                <CopyButton text={JSON.stringify(result.data, null, 2)} />
              </div>
              <div
                style={{
                  background: "#0f172a",
                  padding: 16,
                  overflowX: "auto",
                  maxHeight: 600,
                  overflowY: "auto",
                }}
              >
                <pre
                  style={{
                    margin: 0,
                    color: "#38bdf8",
                    fontFamily: "monospace",
                    fontSize: 14,
                  }}
                >
                  <code>{JSON.stringify(result.data, null, 2)}</code>
                </pre>
              </div>
            </div>
          ) : (
            <div
              className="card"
              style={{
                padding: 20,
                textAlign: "center",
                color: "var(--text-muted)",
              }}
            >
              Không có dữ liệu API trả về (Hệ thống quyết định không gọi API cho
              câu hỏi này).
            </div>
          )}
        </div>
      )}
    </div>
  );
}
