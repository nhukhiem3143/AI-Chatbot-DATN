// import { useState, type FormEvent } from 'react'
// import { Link, useNavigate } from 'react-router-dom'
// import { GraduationCap, IdCard, Lock, Mail, User, UserPlus } from 'lucide-react'
// import { useAuth } from '../context/AuthContext'
// import { roleHome } from '../components/Layout/menus'
// import './Auth.css'

// export default function Register() {
//   const { register } = useAuth()
//   const navigate = useNavigate()
//   const [f, setF] = useState({ name: '', studentId: '', email: '', password: '', confirm: '' })
//   const [error, setError] = useState('')
//   const [busy, setBusy] = useState(false)
//   const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }))

//   const submit = async (e: FormEvent) => {
//     e.preventDefault()
//     if (f.password.length < 6) return setError('Mật khẩu cần ít nhất 6 ký tự')
//     if (f.password !== f.confirm) return setError('Mật khẩu nhập lại không khớp')
//     setError('')
//     setBusy(true)
//     try {
//       const user = await register({ name: f.name, studentId: f.studentId, email: f.email, password: f.password })
//       navigate(roleHome[user.role], { replace: true })
//     } catch (err) {
//       setError(err instanceof Error ? err.message : 'Đăng ký thất bại')
//     } finally {
//       setBusy(false)
//     }
//   }

//   return (
//     <div className="auth">
//       <aside className="auth-side">
//         <span className="brand-mark big"><GraduationCap size={28} /></span>
//         <h2>Tạo tài khoản sinh viên</h2>
//         <p>Chỉ mất một phút để bắt đầu tra cứu và trò chuyện với trợ lý học vụ.</p>
//       </aside>

//       <form className="auth-card" onSubmit={submit}>
//         <h1>Đăng ký</h1>
//         <p className="muted">Điền thông tin để tạo tài khoản mới.</p>

//         <label className="field"><span>Họ và tên</span>
//           <div className="field-input"><User size={16} /><input value={f.name} onChange={set('name')} placeholder="Nguyễn Văn A" required /></div></label>
//         <label className="field"><span>Mã sinh viên</span>
//           <div className="field-input"><IdCard size={16} /><input value={f.studentId} onChange={set('studentId')} placeholder="SV1001" required /></div></label>
//         <label className="field"><span>Email</span>
//           <div className="field-input"><Mail size={16} /><input type="email" value={f.email} onChange={set('email')} placeholder="ban@example.com" required /></div></label>
//         <div className="field-row">
//           <label className="field"><span>Mật khẩu</span>
//             <div className="field-input"><Lock size={16} /><input type="password" value={f.password} onChange={set('password')} required /></div></label>
//           <label className="field"><span>Nhập lại</span>
//             <div className="field-input"><Lock size={16} /><input type="password" value={f.confirm} onChange={set('confirm')} required /></div></label>
//         </div>

//         {error && <div className="form-error">{error}</div>}
//         <button className="btn btn-grad btn-block" disabled={busy}><UserPlus size={16} /> {busy ? 'Đang tạo...' : 'Tạo tài khoản'}</button>
//         <p className="auth-switch">Đã có tài khoản? <Link to="/login">Đăng nhập</Link></p>
//       </form>
//     </div>
//   )
// }
