import { useState, type FormEvent } from 'react'
import { CheckCircle2, Clock, Mail, MapPin, Phone, Send } from 'lucide-react'
import { SITE } from '../config'

export default function ContactPage() {
  const [sent, setSent] = useState(false)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    // TODO: gửi tới API liên hệ khi backend sẵn sàng
    setSent(true)
  }

  const info = [
    { icon: MapPin, label: 'Địa chỉ', value: SITE.address },
    { icon: Phone, label: 'Hotline', value: SITE.hotline },
    { icon: Mail, label: 'Email', value: SITE.email },
    { icon: Clock, label: 'Giờ làm việc', value: SITE.hours },
  ]

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <span className="eyebrow light">Liên hệ</span>
          <h1>Chúng tôi luôn sẵn sàng hỗ trợ</h1>
          <p>Gửi câu hỏi hoặc phản hồi, đội ngũ sẽ liên hệ lại sớm nhất.</p>
        </div>
      </section>

      <section className="container section contact-grid">
        <div className="contact-info">
          {info.map((i) => (
            <div key={i.label} className="contact-item">
              <span className="info-ico"><i.icon size={20} /></span>
              <div><small>{i.label}</small><b>{i.value}</b></div>
            </div>
          ))}
        </div>

        <form className="card contact-form" onSubmit={submit}>
          {sent ? (
            <div className="sent">
              <CheckCircle2 size={42} />
              <h3>Đã gửi thành công</h3>
              <p>Cảm ơn bạn! Chúng tôi sẽ phản hồi qua email.</p>
              <button type="button" className="btn btn-outline" onClick={() => setSent(false)}>Gửi tin khác</button>
            </div>
          ) : (
            <>
              <h3>Gửi tin nhắn</h3>
              <div className="field-row">
                <label className="field"><span>Họ và tên</span><div className="field-input"><input required placeholder="Nguyễn Văn A" /></div></label>
                <label className="field"><span>Email</span><div className="field-input"><input type="email" required placeholder="ban@example.com" /></div></label>
              </div>
              <label className="field"><span>Nội dung</span><div className="field-input"><textarea rows={5} required placeholder="Bạn cần hỗ trợ gì?" /></div></label>
              <button className="btn btn-grad"><Send size={15} /> Gửi tin nhắn</button>
            </>
          )}
        </form>
      </section>
    </>
  )
}
