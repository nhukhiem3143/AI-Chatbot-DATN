import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import {
  advisorApi,
  type AdvisorStudent,
} from "../../services/advisorInboxService";
import "./AdvisorPages.css";

type WarnFilter = "all" | "warning" | "debts" | "unread";

const dash = (v: unknown) =>
  v === null || v === undefined || v === "" ? "—" : String(v);

export default function AdvisorStudents() {
  const [list, setList] = useState<AdvisorStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [lop, setLop] = useState("all");
  const [filter, setFilter] = useState<WarnFilter>("all");

  useEffect(() => {
    advisorApi
      .students()
      .then(setList)
      .catch((e) =>
        setError(e instanceof Error ? e.message : "Không tải được danh sách"),
      )
      .finally(() => setLoading(false));
  }, []);

  const classes = useMemo(() => {
    const m = new Map<string, string>();
    list.forEach((s) => s.maLop && m.set(s.maLop, s.tenLop || s.maLop));
    return [...m.entries()];
  }, [list]);

  const rows = useMemo(() => {
    const kw = q.trim().toLowerCase();
    return list.filter((s) => {
      if (lop !== "all" && s.maLop !== lop) return false;
      if (filter === "warning" && s.warning !== "Cảnh báo học vụ") return false;
      if (filter === "debts" && !(s.debts > 0)) return false;
      if (filter === "unread" && s.unread === 0) return false;
      if (
        kw &&
        !`${s.hoTen} ${s.maSv} ${s.email ?? ""}`.toLowerCase().includes(kw)
      )
        return false;
      return true;
    });
  }, [list, q, lop, filter]);

  return (
    <div className="apage">
      <div className="apage-head">
        <div>
          <h2>Sinh viên phụ trách</h2>
          <small>
            {loading
              ? "Đang tải..."
              : `${rows.length} / ${list.length} sinh viên`}
          </small>
        </div>
      </div>

      <div className="apage-tools">
        <label className="apage-search">
          <Search size={15} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm theo tên, MSSV, email..."
          />
        </label>
        <select value={lop} onChange={(e) => setLop(e.target.value)}>
          <option value="all">Tất cả lớp</option>
          {classes.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value as WarnFilter)}
        >
          <option value="all">Tất cả</option>
          <option value="warning">Cảnh báo học vụ</option>
          <option value="debts">Có môn nợ</option>
          <option value="unread">Có tin nhắn chưa đọc</option>
        </select>
      </div>

      {error && <div className="apage-error">{error}</div>}

      <div className="acard atable-wrap">
        <table className="atable">
          <thead>
            <tr>
              <th>MSSV</th>
              <th>Họ tên</th>
              <th>Lớp</th>
              <th>GPA</th>
              <th>Tín chỉ</th>
              <th>Môn nợ</th>
              <th>Học vụ</th>
              <th>Tin nhắn</th>
              <th>Liên hệ</th>
            </tr>
          </thead>
          <tbody>
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={9} className="atable-empty">
                  Không có sinh viên phù hợp
                </td>
              </tr>
            )}
            {rows.map((s) => (
              <tr key={s.maSv}>
                <td data-label="MSSV" className="atd-id">
                  {s.maSv}
                </td>
                <td data-label="Họ tên" className="atd-name">
                  <b>{s.hoTen}</b>
                </td>
                <td data-label="Lớp">{dash(s.tenLop ?? s.maLop)}</td>
                <td
                  data-label="GPA"
                  className={s.gpa != null && s.gpa < 2 ? "txt-rose" : ""}
                >
                  {s.gpa != null ? s.gpa.toFixed(2) : "—"}
                </td>
                <td data-label="Tín chỉ">{dash(s.credits)}</td>
                <td data-label="Môn nợ">
                  {s.debts > 0 ? (
                    <span className="badge badge-rose">{s.debts}</span>
                  ) : (
                    0
                  )}
                </td>
                <td data-label="Học vụ">
                  {s.warning ? (
                    <span
                      className={`badge badge-${s.warning === "Không" ? "green" : "rose"}`}
                    >
                      {s.warning === "Không" ? "Bình thường" : s.warning}
                    </span>
                  ) : (
                    "—"
                  )}
                </td>
                <td data-label="Tin nhắn">
                  {s.unread > 0 ? (
                    <span className="badge badge-amber">
                      {s.unread} chưa đọc
                    </span>
                  ) : (
                    "—"
                  )}
                </td>
                <td data-label="Liên hệ" className="atable-contact">
                  <div className="ct-row">
                    <span className="ct-label">Email</span>
                    <span className="ct-val">{dash(s.email)}</span>
                  </div>
                  <div className="ct-row">
                    <span className="ct-label">SĐT</span>
                    <span className="ct-val">{dash(s.sdt)}</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
