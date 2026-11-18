import { useState } from "react";
import { Search, Loader2, FileText, BrainCircuit } from "lucide-react";
import { adminService } from "../../services/adminService";
import type { RagTestResponse } from "../../types";
import "./AdminPage.css";

export default function TestRagPage() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<RagTestResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Trạng thái Rerank
  const [useRerank, setUseRerank] = useState(false);
  const [loadingModel, setLoadingModel] = useState(false);

  const handleToggleRerank = async () => {
    if (useRerank) {
      // Đang bật -> Tắt
      setUseRerank(false);
      return;
    }

    // Đang tắt -> Bật (Cần load model)
    setLoadingModel(true);
    setError(null);
    try {
      await adminService.loadReranker();
      setUseRerank(true);
    } catch (err: any) {
      setError(
        err?.response?.data?.detail ||
          err?.message ||
          "Lỗi load model Reranker",
      );
      setUseRerank(false);
    } finally {
      setLoadingModel(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    setError(null);
    setResult(null);
    try {
      // Truyền thêm trạng thái useRerank
      const res = await adminService.testRag(query, useRerank);
      setResult(res);
    } catch (err: any) {
      setError(
        err?.response?.data?.detail ||
          err?.message ||
          "Có lỗi xảy ra khi gọi API RAG",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Kiểm thử RAG</h1>
          <p>Kiểm tra quá trình truy xuất tài liệu (Vector Search, Rerank)</p>
        </div>
      </div>

      <div className="card" style={{ padding: 20, marginBottom: 20 }}>
        {/* Thanh Toggle Rerank */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            marginBottom: 16,
          }}
        >
          <button
            type="button"
            onClick={handleToggleRerank}
            disabled={loadingModel || loading}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "8px 16px",
              borderRadius: 8,
              border: "none",
              cursor: loadingModel ? "not-allowed" : "pointer",
              backgroundColor: useRerank ? "var(--primary)" : "#e2e8f0",
              color: useRerank ? "white" : "#475569",
              transition: "all 0.2s",
              fontWeight: 500,
            }}
          >
            {loadingModel ? (
              <Loader2 size={18} className="spin" />
            ) : (
              <BrainCircuit size={18} />
            )}
            {loadingModel
              ? "Đang tải Model Rerank..."
              : useRerank
                ? "Rerank: ĐANG BẬT"
                : "Rerank: ĐANG TẮT"}
          </button>
          {useRerank && (
            <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
              (Sử dụng mô hình BAAI/bge-reranker-v2-m3 để xếp hạng lại kết quả)
            </span>
          )}
        </div>

        <form onSubmit={handleSearch} style={{ display: "flex", gap: 12 }}>
          <input
            type="text"
            className="form-control flex-1"
            placeholder="Nhập câu hỏi để test (VD: Điều kiện tốt nghiệp là gì?)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            disabled={loadingModel}
          />
          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading || loadingModel || !query.trim()}
          >
            {loading ? (
              <Loader2 size={16} className="spin" />
            ) : (
              <Search size={16} />
            )}
            {loading ? "Đang tìm..." : "Truy xuất"}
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
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <h3 style={{ margin: 0 }}>
              Kết quả tìm thấy ({result.results.length} đoạn)
            </h3>
            <span className="badge badge-blue">
              Thời gian: {result.execution_time_ms} ms
            </span>
          </div>

          {result.results.map((chunk, idx) => (
            <div key={idx} className="card" style={{ padding: 20 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: 12,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    fontWeight: 600,
                    color: "var(--primary)",
                  }}
                >
                  <FileText size={16} /> {chunk.source}
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <span
                    className="badge badge-violet"
                    style={{ textTransform: "uppercase" }}
                  >
                    {chunk.method}
                  </span>
                  <span className="badge badge-green">
                    Score: {chunk.score.toFixed(4)}
                  </span>
                </div>
              </div>
              <p
                style={{
                  margin: 0,
                  fontSize: 14,
                  lineHeight: 1.6,
                  color: "var(--text)",
                }}
              >
                {chunk.content}
              </p>
            </div>
          ))}
          {result.results.length === 0 && (
            <div className="empty">
              Không tìm thấy đoạn tài liệu nào phù hợp với câu hỏi này.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
