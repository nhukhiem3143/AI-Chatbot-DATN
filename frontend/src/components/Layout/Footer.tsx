import { Link } from 'react-router-dom'
import { GraduationCap, Mail, MapPin, Phone } from 'lucide-react'
import { SITE } from '../../config'

export default function Footer({ compact = false }: { compact?: boolean }) {
  const year = new Date().getFullYear()

  if (compact) {
    return (
      <footer className="footer footer-compact">
        <span>© {year} {SITE.shortName} · {SITE.program}</span>
        <span className="footer-compact-links">
          <Link to="/about">Giới thiệu</Link>
          <Link to="/contact">Liên hệ</Link>
          <span>{SITE.hotline}</span>
        </span>
      </footer>
    )
  }

  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <div className="brand brand-light">
            <span className="brand-mark"><GraduationCap size={20} /></span>
            <span className="brand-text"><b>{SITE.shortName}</b><small>{SITE.program}</small></span>
          </div>
          <p>{SITE.fullName}. Trợ lý ảo giúp sinh viên tra cứu thông tin học vụ và tuyển sinh mọi lúc.</p>
        </div>

        <div>
          <h4>Liên kết</h4>
          <Link to="/about">Giới thiệu</Link>
          <Link to="/#tuyen-sinh">Tuyển sinh</Link>
          <Link to="/#dao-tao">Đào tạo từ xa</Link>
          <Link to="/contact">Liên hệ</Link>
        </div>

        <div>
          <h4>Hỗ trợ</h4>
          <Link to="/login">Cổng sinh viên</Link>
          <Link to="/register">Đăng ký tài khoản</Link>
          <Link to="/contact">Gửi phản hồi</Link>
        </div>

        <div>
          <h4>Liên hệ</h4>
          <p className="footer-line"><MapPin size={15} /> {SITE.address}</p>
          <p className="footer-line"><Phone size={15} /> {SITE.hotline}</p>
          <p className="footer-line"><Mail size={15} /> {SITE.email}</p>
        </div>
      </div>
      <div className="footer-bottom">
        <div className="container">© {year} {SITE.shortName}. Bảo lưu mọi quyền.</div>
      </div>
    </footer>
  )
}
