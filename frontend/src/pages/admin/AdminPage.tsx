import { useMemo, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { Eye, FileText, Layers, RefreshCw, Search, Trash2 } from "lucide-react";
import { useDocs } from "../../hooks/useAdmin";
import FileUploader from "./FileUploader";
import ChartCard from "../../components/Charts/ChartCard";
import { COLORS, tooltipStyle } from "../../components/Charts/chartTheme";
import type { DocCategory, DocStatus } from "../../types";
import DocResultModal, { buildNotice, type Notice } from "./DocResultModal";
import "./AdminPage.css";

const CATEGORIES: DocCategory[] = ["Học vụ", "Tuyển sinh", "Tài chính", "Khác"];
const ACCEPT = ".md";
const STATUS: Record<DocStatus, { label: string; tone: string }> = {
  indexed: { label: "Đã học", tone: "green" },
  processing: { label: "Đang xử lý", tone: "amber" },
  error: { label: "Lỗi", tone: "rose" },
};
const STATUS_COLOR: Record<DocStatus, string> = {
  indexed: COLORS.green,
  processing: COLORS.amber,
  error: COLORS.rose,
};

/** Quản lý tài liệu cho bot (RAG). */
export default function AdminPage() {
  const { docs, loading, error, upload, reindex, remove } = useDocs();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<"all" | DocCategory>("all");
  const [st, setSt] = useState<"all" | DocStatus>("all");
  const [uploadCat, setUploadCat] = useState<DocCategory>("Học vụ");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState<string | null>(null); // nội dung đang xử lý, null = rảnh

  const filtered = useMemo(
    () =>
      docs.filter(
        (d) =>
          d.name.toLowerCase().includes(q.toLowerCase()) &&
          (cat === "all" || d.category === cat) &&
          (st === "all" || d.status === st),
      ),
    [docs, q, cat, st],
  );

  const byStatus = (["indexed", "processing", "error"] as DocStatus[]).map(
    (s) => ({
      key: s,
      name: STATUS[s].label,
      value: docs.filter((d) => d.status === s).length,
    }),
  );
  const totalChunks = docs.reduce((s, d) => s + d.chunks, 0);

  /* ---------- Thao tác: luôn đọc kết quả thật từ backend rồi mới thông báo ---------- */
  const handleUpload = async (files: File[]) => {
    if (busy || files.length === 0) return;
    setBusy(
      files.length > 1
        ? `Đang xử lý ${files.length} tài liệu...`
        : "Đang xử lý tài liệu...",
    );
    try {
      setNotice(buildNotice(await upload(files, uploadCat), "upload"));
    } finally {
      setBusy(null);
    }
  };

  const handleReindex = async (id: string) => {
    if (busy) return;
    setBusy("Đang index lại tài liệu...");
    try {
      setNotice(buildNotice([await reindex(id)], "reindex"));
    } finally {
      setBusy(null);
    }
  };

  const handleDelete = async (d: { id: string; name: string }) => {
    if (busy || !window.confirm(`Xóa "${d.name}"?`)) return;
    setBusy("Đang xóa tài liệu...");
    try {
      const r = await remove(d.id);
      // Xóa thành công: danh sách tự cập nhật nên không cần modal; thất bại mới báo
      if (!r.success) setNotice(buildNotice([r], "delete"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Quản lý tài liệu cho bot</h1>
          <p>Tải quy chế, thông báo, hướng dẫn để bot học và trích dẫn nguồn</p>
        </div>
      </div>

      <div className="grid grid-docs">
        <div className="docs-left">
          <FileUploader
            variant="dropzone"
            accept={ACCEPT}
            maxSizeMB={25}
            title="Kéo thả file Markdown (.md) vào đây"
            hint="Quy chế, thông báo, hướng dẫn · tối đa 25 MB mỗi tệp"
            onFiles={(f) => void handleUpload(f)}
          />
          <div className="upload-cat">
            <span>Phân loại khi tải lên:</span>
            {CATEGORIES.map((c) => (
              <button
                key={c}
                className={`chip ${uploadCat === c ? "on" : ""}`}
                onClick={() => setUploadCat(c)}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <ChartCard
          title="Trạng thái tài liệu"
          subtitle={`${totalChunks.toLocaleString("vi-VN")} đoạn đã được index`}
          className="docs-chart"
        >
          <div className="docs-donut">
            <div className="donut-wrap">
              <ResponsiveContainer width="100%" height={130}>
                <PieChart>
                  <Pie
                    data={byStatus}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={38}
                    outerRadius={58}
                    paddingAngle={3}
                    stroke="none"
                  >
                    {byStatus.map((s) => (
                      <Cell key={s.key} fill={STATUS_COLOR[s.key]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
              <div className="donut-center">
                <b>{docs.length}</b>
                <small>tệp</small>
              </div>
            </div>
            <ul className="topic-list">
              {byStatus.map((s) => (
                <li key={s.key}>
                  <i style={{ background: STATUS_COLOR[s.key] }} />
                  <span>{s.name}</span>
                  <b>{s.value}</b>
                </li>
              ))}
            </ul>
          </div>
        </ChartCard>
      </div>

      <div className="toolbar">
        <label className="search">
          <Search size={16} />
          <input
            placeholder="Tìm tài liệu..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <select
          className="select"
          value={cat}
          onChange={(e) => setCat(e.target.value as "all" | DocCategory)}
        >
          <option value="all">Phân loại: Tất cả</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          className="select"
          value={st}
          onChange={(e) => setSt(e.target.value as "all" | DocStatus)}
        >
          <option value="all">Trạng thái: Tất cả</option>
          {(Object.keys(STATUS) as DocStatus[]).map((s) => (
            <option key={s} value={s}>
              {STATUS[s].label}
            </option>
          ))}
        </select>
      </div>

      <div className="card table-card">
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: "34%" }}>Tên tài liệu</th>
                <th>Phân loại</th>
                <th>Ngày tải</th>
                <th>Trạng thái</th>
                <th className="right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={5} className="empty">
                    Đang tải...
                  </td>
                </tr>
              )}
              {!loading && error && (
                <tr>
                  <td colSpan={5} className="empty">
                    Không tải được danh sách tài liệu: {error}
                  </td>
                </tr>
              )}
              {!loading && !error && filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="empty">
                    Không có tài liệu phù hợp
                  </td>
                </tr>
              )}
              {filtered.map((d) => (
                <tr key={d.id}>
                  <td>
                    <div className="file-cell">
                      <span className="file-ico">
                        <FileText size={18} />
                      </span>
                      <div>
                        <b>{d.name}</b>
                        <small>
                          {d.size}
                          {d.chunks > 0 && (
                            <>
                              {" "}
                              · <Layers size={11} /> {d.chunks} đoạn
                            </>
                          )}
                        </small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className="badge badge-blue">{d.category}</span>
                  </td>
                  <td>{d.uploadedAt}</td>
                  <td>
                    <span
                      className={`badge badge-${STATUS[d.status].tone}`}
                      title={d.error}
                    >
                      {d.status === "processing" && <i className="spin" />}
                      {STATUS[d.status].label}
                    </span>
                  </td>
                  <td className="right">
                    <div className="row-actions">
                      <button title="Xem">
                        <Eye size={16} />
                      </button>
                      <button
                        title="Index lại"
                        onClick={() => void handleReindex(d.id)}
                        disabled={!!busy || d.status === "processing"}
                      >
                        <RefreshCw size={16} />
                      </button>
                      <button
                        title="Xóa"
                        className="danger"
                        onClick={() => void handleDelete(d)}
                        disabled={!!busy}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Đang xử lý (upload/index có thể mất vài chục giây lần đầu vì phải load model embedding) */}
      {busy && (
        <div className="result-overlay" role="status" aria-live="polite">
          <div className="result-modal info">
            <span className="result-ico">
              <i className="result-spinner" />
            </span>
            <h2>{busy}</h2>
            <p>
              Vui lòng không đóng trang. Lần đầu có thể lâu hơn vì hệ thống cần
              nạp mô hình embedding.
            </p>
          </div>
        </div>
      )}

      <DocResultModal notice={notice} onClose={() => setNotice(null)} />
    </div>
  );
}
