import { Bot, Database, FileSearch, Network, ShieldCheck, Users } from 'lucide-react'
import { SITE } from '../config'

const VALUES = [
  { icon: Bot, tone: 'blue', title: 'Trợ lý ảo thông minh', text: 'Hiểu câu hỏi tiếng Việt, trả lời tuyển sinh và học vụ nhanh chóng.' },
  { icon: FileSearch, tone: 'teal', title: 'Trả lời có căn cứ', text: 'Dựa trên tài liệu chính thức của trường và luôn kèm nguồn trích dẫn.' },
  { icon: Users, tone: 'violet', title: 'Có cố vấn đồng hành', text: 'Câu hỏi khó được chuyển cho cố vấn học tập xử lý.' },
]

const SERVICES = [
  { name: 'ai-service', text: 'Sinh câu trả lời' },
  { name: 'intent-service', text: 'Nhận diện ý định' },
  { name: 'rag-service', text: 'Truy xuất tài liệu' },
  { name: 'data-service', text: 'Dữ liệu điểm, lịch thi' },
]

export default function AboutPage() {
  return (
    <>
      <section className="page-hero">
        <div className="container">
          <span className="eyebrow light">Giới thiệu</span>
          <h1>Trợ lý hỗ trợ sinh viên {SITE.shortName}</h1>
          <p>Hệ thống chatbot giúp sinh viên {SITE.program.toLowerCase()} tra cứu thông tin và được hỗ trợ học vụ liên tục.</p>
        </div>
      </section>

      <section className="container section">
        <div className="card-row">
          {VALUES.map((v) => (
            <div key={v.title} className={`info-card static tone-${v.tone}`}>
              <span className="info-ico"><v.icon size={22} /></span>
              <b>{v.title}</b>
              <p>{v.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="container section">
        <div className="section-head left">
          <span className="eyebrow"><Network size={13} /> Kiến trúc</span>
          <h2>Hệ thống gồm các dịch vụ độc lập</h2>
        </div>
        <div className="svc-grid">
          {SERVICES.map((s) => (
            <div key={s.name} className="svc-card">
              <Database size={18} />
              <b>{s.name}</b>
              <small>{s.text}</small>
            </div>
          ))}
        </div>
        <p className="note-line"><ShieldCheck size={15} /> Thông tin cá nhân chỉ hiển thị sau khi đăng nhập.</p>
      </section>
    </>
  )
}
