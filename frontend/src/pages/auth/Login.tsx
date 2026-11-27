import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  GraduationCap,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { roleHome } from "../../components/Layout/menus";
// Đặt ảnh vào src/assets/ với đúng tên (hoặc sửa lại đường dẫn bên dưới)
import campusImg from "../../assets/icons/campus.jpg";
import logoImg from "../../assets/icons/logo.png";
import "./Auth.css";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    setError("");
    setBusy(true);
    try {
      const user = await login(identifier, password);
      navigate(from ?? roleHome[user.role], { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng nhập thất bại");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="lg">
      {/* ===== Cột trái: ảnh + giới thiệu ===== */}
      <aside
        className="lg-side"
        style={{ backgroundImage: `url(${campusImg})` }}
      >
        <div className="lg-side-overlay" />

        <div className="lg-brand">
          <span className="lg-logo">
            {logoImg ? (
              <img src={logoImg} alt="Logo" />
            ) : (
              <GraduationCap size={22} />
            )}
          </span>
          <div>
            <strong>Cố vấn Học tập AI</strong>
            <small>ETALI • Viện công nghệ giáo dục</small>
          </div>
          <span className="lg-brand-divider" />
          <div className="lg-brand-school">
            <small>Trường Đại Học Kỹ Thuật Công Nghiệp Thái Nguyên</small>
          </div>
        </div>

        <div className="lg-side-content">
          <span className="lg-pill">TNUT SMART MENTOR</span>
          <h2>
            Hệ thống <em>Cố vấn</em>
            <br />
            Học tập Thông minh
          </h2>
          <p>
            Giải đáp học vụ, tuyển sinh, học phí và tư vấn học tập cho sinh viên
            với công nghệ RAG + RASA + LLM tiên tiến.
          </p>
          <div className="lg-chips">
            <span>RAG + LLM</span>
            <span>Hỗ trợ 24/7</span>
            <span>Sinh viên TNUT</span>
          </div>
        </div>
      </aside>

      {/* ===== Cột phải: form đăng nhập ===== */}
      <main className="lg-main">
        <div className="lg-form-wrap">
          <Link to="/" className="lg-back">
            <ArrowLeft size={16} /> Về trang chủ
          </Link>

          <form className="lg-form" onSubmit={submit}>
            <h1>Đăng nhập</h1>

            <label className="lg-field">
              <span>Tên đăng nhập</span>
              <input
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Nhập tên đăng nhập"
                autoComplete="username"
                autoFocus
                required
              />
            </label>

            <label className="lg-field">
              <span>Mật khẩu</span>
              <div className="lg-pass">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="lg-eye"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>

            {error && <div className="form-error">{error}</div>}

            <button className="lg-submit" disabled={busy}>
              {busy ? (
                "Đang xác thực..."
              ) : (
                <>
                  Đăng nhập <ArrowRight size={16} />
                </>
              )}
            </button>

            <p className="lg-note">
              Quên mật khẩu? Vui lòng liên hệ bộ phận CNTT
            </p>
          </form>
        </div>
      </main>
    </div>
  );
}
