import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { GraduationCap, Lock, LogIn, ShieldCheck, User } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { DEMO_ACCOUNTS } from '../../context/demoAccounts'
import { roleHome } from '../../components/Layout/menus'
import './Auth.css'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e?: FormEvent, u = username, p = password) => {
    e?.preventDefault()
    setError('')
    setBusy(true)
    try {
      const user = await login(u, p)
      navigate(from ?? roleHome[user.role], { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập thất bại')
    } finally {
      setBusy(false)
    }
  }

  const demo = (key: string) => {
    setUsername(key)
    setPassword(DEMO_ACCOUNTS[key].password)
    void submit(undefined, key, DEMO_ACCOUNTS[key].password)
  }

  return (
    <div className="auth">
      <aside className="auth-side">
        <span className="brand-mark big"><GraduationCap size={28} /></span>
        <h2>Cổng thông tin &amp; trợ lý học vụ</h2>
        <p>Tra cứu điểm, lịch thi, học phí và trò chuyện với trợ lý ảo mọi lúc.</p>
        <ul>
          <li><ShieldCheck size={16} /> Dữ liệu cá nhân được bảo mật</li>
          <li><ShieldCheck size={16} /> Cố vấn học tập hỗ trợ trực tiếp</li>
          <li><ShieldCheck size={16} /> Trả lời kèm trích dẫn quy chế</li>
        </ul>
      </aside>

      <form className="auth-card" onSubmit={submit}>
        <h1>Đăng nhập</h1>
        <p className="muted">Chào mừng trở lại! Vui lòng nhập thông tin tài khoản.</p>

        <label className="field">
          <span>Tên đăng nhập</span>
          <div className="field-input"><User size={16} /><input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="VD: sv" autoFocus required /></div>
        </label>
        <label className="field">
          <span>Mật khẩu</span>
          <div className="field-input"><Lock size={16} /><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••" required /></div>
        </label>

        {error && <div className="form-error">{error}</div>}

        <button className="btn btn-grad btn-block" disabled={busy}><LogIn size={16} /> {busy ? 'Đang đăng nhập...' : 'Đăng nhập'}</button>

        <div className="demo-box">
          <small>Dùng nhanh tài khoản demo (mật khẩu 123456):</small>
          <div>
            <button type="button" className="chip" onClick={() => demo('sv')}>Sinh viên</button>
            <button type="button" className="chip" onClick={() => demo('covan')}>Cố vấn</button>
            <button type="button" className="chip" onClick={() => demo('admin')}>Admin</button>
          </div>
        </div>

        <p className="auth-switch">Chưa có tài khoản? <Link to="/register">Đăng ký</Link></p>
      </form>
    </div>
  )
}
