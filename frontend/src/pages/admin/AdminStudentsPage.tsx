import { useState, useEffect } from "react";
import { Search, Loader2, X, Save, NotebookPen } from "lucide-react";
import { adminService } from "../../services/adminService";
import type { StudentGrade } from "../../types";
import "./AdminPage.css";

type Field = "diem_thanh_phan" | "diem_thi";
type Edit = Partial<Record<Field, string>>;

/** MySQL DECIMAL thường được trả về dạng chuỗi ("7.50") nên cần chuyển về số */
const toText = (v: number | string | null | undefined) =>
  v === null || v === undefined || v === "" ? "" : String(Number(v));

/** Tạm tính điểm tổng, làm tròn 2 chữ số (cùng công thức với backend / trigger). */
const previewTotal = (g: StudentGrade, tp: string, thi: string) => {
  if (tp === "" || thi === "") return null;
  const val =
    (Number(tp) * Number(g.ty_le_diem_thanh_phan)) / 100 +
    (Number(thi) * Number(g.ty_le_diem_thi)) / 100;
  return Math.round(val * 100) / 100;
};

/** Quy đổi điểm hệ 10 sang điểm chữ + hệ 4 (đồng bộ thang mới). */
const previewLetter = (score: number): { chu: string; so: number } => {
  if (score >= 9.0) return { chu: "A+", so: 4.0 };
  if (score >= 8.5) return { chu: "A",  so: 3.7 };
  if (score >= 8.0) return { chu: "B+", so: 3.5 };
  if (score >= 7.0) return { chu: "B",  so: 3.0 };
  if (score >= 6.5) return { chu: "C+", so: 2.5 };
  if (score >= 5.5) return { chu: "C",  so: 2.0 };
  if (score >= 5.0) return { chu: "D+", so: 1.5 };
  if (score >= 4.0) return { chu: "D",  so: 1.0 };
  return { chu: "F", so: 0 };
};

const isValidScore = (v: string) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n <= 10;
};

export default function AdminStudentsPage() {
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  // Grade modal state
  const [gradeStudent, setGradeStudent] = useState<any | null>(null);
  const [grades, setGrades] = useState<StudentGrade[]>([]);
  const [gradesLoading, setGradesLoading] = useState(false);
  const [gradesError, setGradesError] = useState<string | null>(null);
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await adminService.listStudents();
        setStudents(res);
      } catch (err: any) {
        setError(err.message || "Không thể tải danh sách sinh viên");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  const filtered = students.filter(
    (s) =>
      (s.ho_ten || "").toLowerCase().includes(search.toLowerCase()) ||
      (s.ma_sv || "").toLowerCase().includes(search.toLowerCase()),
  );

  const openGrades = async (student: any) => {
    setGradeStudent(student);
    setGrades([]);
    setEdits({});
    setGradesError(null);
    setGradesLoading(true);
    try {
      const res = await adminService.listGrades(student.ma_sv);
      setGrades(res);
    } catch (err: any) {
      setGradesError(err.message || "Không thể tải điểm");
    } finally {
      setGradesLoading(false);
    }
  };

  const closeGrades = () => {
    setGradeStudent(null);
    setGrades([]);
    setEdits({});
    setGradesError(null);
  };

  const handleChange = (id: string, field: Field, value: string) =>
    setEdits((prev) => ({ ...prev, [id]: { ...prev[id], [field]: value } }));

  const handleSave = async (g: StudentGrade) => {
    const edit = edits[g.id];
    if (!edit) return;

    const tp = edit.diem_thanh_phan ?? toText(g.diem_thanh_phan);
    const thi = edit.diem_thi ?? toText(g.diem_thi);

    if (
      (tp === "" && toText(g.diem_thanh_phan) !== "") ||
      (thi === "" && toText(g.diem_thi) !== "")
    ) {
      setToast("Không được để trống điểm đã có");
      return;
    }
    if (tp === "" && thi === "") {
      setToast("Chưa nhập điểm");
      return;
    }
    if (![tp, thi].every((v) => v === "" || isValidScore(v))) {
      setToast("Điểm phải là số từ 0 đến 10");
      return;
    }

    setSavingId(g.id);
    try {
      const res = await adminService.updateGrade({
        ma_sv: g.ma_sv,
        ma_lop_hp: g.ma_lop_hp,
        lan_hoc: g.lan_hoc,
        diem_thanh_phan: tp === "" ? null : Number(tp),
        diem_thi: thi === "" ? null : Number(thi),
      });

      setGrades((prev) =>
        prev.map((x) => (x.id === g.id ? { ...x, ...res.grade } : x)),
      );
      setEdits((prev) => {
        const next = { ...prev };
        delete next[g.id];
        return next;
      });
      setToast(`Đã cập nhật điểm môn ${g.ten_mon}`);
    } catch (err: any) {
      setToast(err.message || "Cập nhật điểm thất bại");
    } finally {
      setSavingId(null);
    }
  };

  const scoreInput = (g: StudentGrade, field: Field) => (
    <input
      type="number"
      min={0}
      max={10}
      step={0.1}
      className="grade-input"
      value={edits[g.id]?.[field] ?? toText(g[field])}
      disabled={savingId === g.id}
      onChange={(e) => handleChange(g.id, field, e.target.value)}
    />
  );

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Quản lý Sinh viên</h1>
          <p>Dữ liệu được đồng bộ trực tiếp từ cơ sở dữ liệu nhà trường.</p>
        </div>
      </div>

      <div className="toolbar">
        <label className="search">
          <Search size={16} />
          <input
            placeholder="Tìm theo tên hoặc mã SV..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>

      <div className="card table-card">
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>Mã SV</th>
                <th>Họ và Tên</th>
                <th>Hệ Đào Tạo (Mã CTĐT)</th>
                <th>Năm Nhập Học</th>
                <th>Trạng thái</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={6} className="empty">
                    <Loader2 className="spin" /> Đang tải dữ liệu...
                  </td>
                </tr>
              )}
              {error && (
                <tr>
                  <td colSpan={6} className="empty" style={{ color: "var(--danger)" }}>
                    {error}
                  </td>
                </tr>
              )}
              {!loading && !error && filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="empty">
                    Không tìm thấy sinh viên nào.
                  </td>
                </tr>
              )}
              {!loading &&
                !error &&
                filtered.map((s, idx) => (
                  <tr key={s.ma_sv || idx}>
                    <td>
                      <b>{s.ma_sv}</b>
                    </td>
                    <td>{s.ho_ten}</td>
                    <td>
                      <span className="badge badge-blue">{s.ma_ctdt}</span>
                    </td>
                    <td>{s.nam_nhap_hoc}</td>
                    <td>
                      <span
                        className={`badge badge-${s.trang_thai === "Đang học" ? "green" : "rose"}`}
                      >
                        {s.trang_thai || "—"}
                      </span>
                    </td>
                    <td>
                      <button className="btn-mini" onClick={() => openGrades(s)}>
                        <NotebookPen size={14} /> Xem điểm
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      {gradeStudent && (
        <div className="modal-overlay" onClick={closeGrades}>
          <div
            className="modal"
            style={{ width: "min(1100px, 95vw)", maxWidth: "95vw" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <h2>
                Điểm của {gradeStudent.ho_ten} — <code>{gradeStudent.ma_sv}</code>
              </h2>
              <button className="btn-icon" onClick={closeGrades} aria-label="Đóng">
                <X size={18} />
              </button>
            </div>

            <div className="modal-body">
              {gradesLoading && (
                <div className="empty">
                  <Loader2 className="spin" /> Đang tải điểm...
                </div>
              )}
              {gradesError && (
                <div className="empty" style={{ color: "var(--danger)" }}>
                  {gradesError}
                </div>
              )}
              {!gradesLoading && !gradesError && grades.length === 0 && (
                <div className="empty">Chưa có bản ghi điểm nào.</div>
              )}

              {!gradesLoading && !gradesError && grades.length > 0 && (
                <div className="table-scroll">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Mã môn</th>
                        <th>Tên môn</th>
                        <th>TC</th>
                        <th>Học kỳ</th>
                        <th>Năm học</th>
                        <th>Lần</th>
                        <th>Điểm TP</th>
                        <th>Điểm thi</th>
                        <th>Tổng</th>
                        <th>Chữ</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {grades.map((g) => {
                        const edit = edits[g.id];
                        const preview = edit
                          ? previewTotal(
                              g,
                              edit.diem_thanh_phan ?? toText(g.diem_thanh_phan),
                              edit.diem_thi ?? toText(g.diem_thi),
                            )
                          : null;
                        return (
                          <tr key={g.id}>
                            <td>
                              <b>{g.ma_mon}</b>
                            </td>
                            <td>
                              {g.ten_mon}
                              <br />
                              <small>
                                Tỷ lệ {g.ty_le_diem_thanh_phan}/{g.ty_le_diem_thi}
                              </small>
                            </td>
                            <td>{g.so_tin_chi}</td>
                            <td>{g.hoc_ky}</td>
                            <td>{g.nam_hoc}</td>
                            <td>{g.lan_hoc}</td>
                            <td>{scoreInput(g, "diem_thanh_phan")}</td>
                            <td>{scoreInput(g, "diem_thi")}</td>
                          <td>
                            <b>{preview ?? (toText(g.diem_cuoi) || "—")}</b>
                            {preview !== null && (
                              <small>
                                {" "}({previewLetter(preview).chu} – {previewLetter(preview).so.toFixed(1)})
                              </small>
                            )}
                          </td>
                          <td>
                              {preview !== null
                                ? previewLetter(preview).chu
                                : (g.diem_chu ?? "—")}
                            </td>
                            <td>
                              <button
                                className="btn-mini"
                                disabled={!edit || savingId !== null}
                                onClick={() => handleSave(g)}
                              >
                                {savingId === g.id ? (
                                  <Loader2 size={14} className="spin" />
                                ) : (
                                  <Save size={14} />
                                )}{" "}
                                Lưu
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}