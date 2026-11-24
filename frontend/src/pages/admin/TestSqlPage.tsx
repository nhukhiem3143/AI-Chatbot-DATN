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

  const statBox = {
    background: "#f8fafc",
    padding: 12,
    borderRadius: 8,
    border: "1px solid #e2e8f0",
    minWidth: 0,
    overflowWrap: "anywhere",
  } as const;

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
          <div className="tp-form-row">
            <div className="tp-field">
              <label className="tp-label">Câu hỏi của người dùng</label>
              <input
                type="text"
                className="form-control"
                placeholder="VD: Điểm môn Toán của em bao nhiêu?"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
              />
            </div>
            <div className="tp-field-side">
              <label className="tp-label">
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
            className="btn btn-primary tp-submit"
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
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(min(200px, 100%), 1fr))",
                gap: 16,
              }}
            >
              <div style={statBox}>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  Intent (Ý định)
                </div>
                <div style={{ fontWeight: 600, fontSize: 16 }}>
                  {result.route_info?.intent || "Không xác định"}
                </div>
              </div>
              <div style={statBox}>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  Action (Hành động)
                </div>
                <div style={{ fontWeight: 600, fontSize: 16 }}>
                  {result.route_info?.action || "Không xác định"}
                </div>
              </div>
              <div style={statBox}>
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
            className="card tp-api-card"
            style={{
              padding: 16,
              background: "#f8fafc",
              borderLeft: "4px solid var(--primary)",
            }}
          >
            <div style={{ minWidth: 0 }}>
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
              <div className="tp-api-url">
                <ExternalLink size={16} /> <span>{result.api_url}</span>
              </div>
            </div>
            <span className="badge badge-blue" style={{ flex: "none" }}>
              Thời gian: {result.execution_time_ms} ms
            </span>
          </div>

          {/* DATA JSON */}
          {result.data ? (
            <div className="card" style={{ padding: 0, overflow: "hidden" }}>
              <div className="tp-json-head">
                <div className="tp-json-title">
                  <Database size={18} style={{ flex: "none" }} /> 3. Dữ liệu
                  JSON trả về (Dùng để nhồi vào Prompt cho LLM)
                </div>
                <CopyButton text={JSON.stringify(result.data, null, 2)} />
              </div>
              <div className="tp-json-body">
                <pre>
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
