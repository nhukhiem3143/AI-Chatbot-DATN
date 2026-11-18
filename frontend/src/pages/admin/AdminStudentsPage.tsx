import { useState, useEffect } from "react";
import { Search, Loader2 } from "lucide-react";
import { adminService } from "../../services/adminService";
import "./AdminPage.css";

export default function AdminStudentsPage() {
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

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

  const filtered = students.filter(
    (s) =>
      (s.ho_ten || "").toLowerCase().includes(search.toLowerCase()) ||
      (s.ma_sv || "").toLowerCase().includes(search.toLowerCase()),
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
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={5} className="empty">
                    <Loader2 className="spin" /> Đang tải dữ liệu...
                  </td>
                </tr>
              )}
              {error && (
                <tr>
                  <td
                    colSpan={5}
                    className="empty"
                    style={{ color: "var(--danger)" }}
                  >
                    {error}
                  </td>
                </tr>
              )}
              {!loading && !error && filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="empty">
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
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
