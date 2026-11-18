import { useState, useEffect } from "react";
import { Search, Loader2 } from "lucide-react";
import { adminService } from "../../services/adminService";
import "./AdminPage.css";

export default function AdminUsersPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    adminService
      .listUsers()
      .then((res) => {
        setUsers(res);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const handleToggleStatus = async (user: any) => {
    // Đổi status thành is_active (1 là hoạt động, 0 là khóa)
    const newStatus = user.is_active ? 0 : 1;
    if (!window.confirm(`Đổi trạng thái tài khoản ${user.username}?`)) return;

    try {
      await adminService.updateUserStatus(user.id, newStatus);
      // Cập nhật lại state local
      setUsers(
        users.map((u) =>
          u.id === user.id ? { ...u, is_active: newStatus } : u,
        ),
      );
    } catch (e) {
      alert("Lỗi cập nhật trạng thái!");
    }
  };

  const filtered = users.filter((u) =>
    (u.username || "").toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Quản lý Người dùng & Phân quyền</h1>
          <p>Quản lý tài khoản đăng nhập hệ thống (Admin, Cố vấn).</p>
        </div>
      </div>

      <div className="toolbar">
        <label className="search">
          <Search size={16} />
          <input
            placeholder="Tìm tài khoản..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>

      <div className="card table-card">
        <table className="table">
          <thead>
            <tr>
              <th>Tài khoản</th>
              <th>Họ tên</th>
              <th>Vai trò</th>
              <th>Ngày tạo</th>
              <th>Trạng thái</th>
              <th className="right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={6} className="empty">
                  <Loader2 className="spin" /> Đang tải...
                </td>
              </tr>
            )}

            {!loading &&
              filtered.map((u, idx) => (
                <tr key={u.id || idx}>
                  <td>
                    <b>{u.username}</b>
                  </td>
                  <td>{u.ho_ten || "—"}</td>
                  <td>
                    <span
                      className={`badge badge-${u.role === "ADMIN" ? "violet" : "amber"}`}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td>
                    {u.created_at
                      ? new Date(u.created_at).toLocaleDateString("vi-VN")
                      : "—"}
                  </td>
                  <td>
                    <span
                      className={`badge badge-${u.is_active ? "green" : "rose"}`}
                    >
                      {u.is_active ? "Hoạt động" : "Đã khóa"}
                    </span>
                  </td>
                  <td className="right">
                    <button
                      onClick={() => handleToggleStatus(u)}
                      className={`btn btn-sm ${u.is_active ? "btn-outline-danger" : "btn-primary"}`}
                    >
                      {u.is_active ? "Khóa" : "Mở khóa"}
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
