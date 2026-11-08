import { Link } from 'react-router-dom'
import { GraduationCap, Mail, MapPin, Phone } from 'lucide-react'
import { SITE } from '../../config'
import './FooterContact.css'

// Tìm theo tên địa điểm để Google hiện thẻ thông tin (tên, đánh giá, nút "Mở trong Maps")
const MAP_QUERY = 'Trường Đại Học Kỹ Thuật Công Nghiệp, 666 Đ. 3/2, Tích Lương, Thái Nguyên'
const MAP_EMBED = `https://www.google.com/maps?q=${encodeURIComponent(MAP_QUERY)}&hl=vi&z=11&output=embed`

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
      <div className="container footer-grid footer-grid-map">
        <div className="footer-brand">
          <div className="brand brand-light">
            <span className="brand-mark"><GraduationCap size={20} /></span>
            <span className="brand-text"><b>{SITE.shortName}</b><small>{SITE.program}</small></span>
          </div>
          <p>Trợ lý ảo giúp sinh viên tra cứu thông tin học vụ và tuyển sinh mọi lúc.</p>

          <div className="footer-contact">
            <p className="footer-line"><MapPin size={15} /> {SITE.address}</p>
            <p className="footer-line"><Phone size={15} /> {SITE.hotline}</p>
            <p className="footer-line"><Mail size={15} /> {SITE.email}</p>
          </div>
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
          <Link to="/contact">Gửi phản hồi</Link>
        </div>

        <div className="footer-map">
          <iframe
            title="Bản đồ Trường Đại học Kỹ thuật Công nghiệp Thái Nguyên"
            src={MAP_EMBED}
            loading="lazy"
            allowFullScreen
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      </div>
      <div className="footer-bottom">
        <div className="container">© {year} {SITE.shortName}. Bảo lưu mọi quyền.</div>
      </div>
    </footer>
  )
}