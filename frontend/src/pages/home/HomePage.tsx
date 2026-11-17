import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Clock,
  FileCheck2,
  GraduationCap,
  Headset,
  MessageCircle,
  Search,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { CHAT_EVENTS, SITE } from "../../config";
import "./HomePage.css";

// TODO: Bạn thay đường dẫn ảnh thật của bạn vào 2 dòng dưới đây
import etaliLogo from "../../assets/icons/logo_etali.png"; // <-- Sửa lại đường dẫn logo ETALI
import campusImg from "../../assets/icons/campus.jpg"; // <-- Sửa lại đường dẫn ảnh trường thật

const ask = (q: string) =>
  window.dispatchEvent(new CustomEvent(CHAT_EVENTS.ask, { detail: q }));
const openChat = () => window.dispatchEvent(new Event(CHAT_EVENTS.open));

const CARDS = [
  {
    icon: BookOpen,
    tone: "blue",
    title: "Ngành đào tạo",
    text: "Danh sách ngành hệ từ xa, thời gian và hình thức học.",
    q: "Các ngành đào tạo từ xa có những gì?",
  },
  {
    icon: FileCheck2,
    tone: "teal",
    title: "Điều kiện xét tuyển",
    text: "Đối tượng, hồ sơ và hình thức xét tuyển.",
    q: "Điều kiện xét tuyển",
  },
  {
    icon: CalendarDays,
    tone: "violet",
    title: "Lịch tuyển sinh",
    text: "Thời gian nhận hồ sơ và nhập học.",
    q: "Lịch tuyển sinh",
  },
];

const FEATURES = [
  {
    icon: Clock,
    title: "Hỗ trợ 24/7",
    text: "Trợ lý ảo trả lời mọi lúc, mọi nơi.",
  },
  {
    icon: Search,
    title: "Tra cứu nhanh",
    text: "Điểm, lịch thi, học phí trong vài giây.",
  },
  {
    icon: Sparkles,
    title: "Trích dẫn nguồn",
    text: "Mỗi câu trả lời kèm quy chế liên quan.",
  },
  {
    icon: Headset,
    title: "Cố vấn đồng hành",
    text: "Chuyển cho cố vấn khi cần người thật.",
  },
];

const STEPS = [
  { t: "Đăng ký hồ sơ", d: "Nộp hồ sơ trực tuyến theo hướng dẫn." },
  { t: "Xét tuyển", d: "Nhà trường xét duyệt và thông báo kết quả." },
  { t: "Nhập học", d: "Hoàn tất thủ tục và nhận tài khoản sinh viên." },
  { t: "Học tập", d: "Học trực tuyến, tra cứu và nhận hỗ trợ." },
];

export default function HomePage() {
  return (
    <>
      {/* Dải Logo ETALI dưới Header */}
      <div className="etali-strip">
        <div className="container etali-strip-inner">
          <img
            src={etaliLogo}
            alt="ETALI Logo"
            className="etali-logo"
            draggable={false}
            onDragStart={(e) => e.preventDefault()}
          />

          <div className="etali-titles">
            <h2>TRƯỜNG ĐẠI HỌC KỸ THUẬT CÔNG NGHIỆP</h2>
            <p>VIỆN CÔNG NGHỆ GIÁO DỤC VÀ ĐÀO TẠO MỞ</p>
          </div>
        </div>
      </div>

      <section className="hero">
        <div className="hero-blob b1" />
        <div className="hero-blob b2" />
        <div className="hero-grid">
          <div className="hero-text">
            <span className="hero-tag">
              <Sparkles size={14} /> {SITE.program} · Trợ lý AI hỗ trợ 24/7
            </span>
            <h1>
              {SITE.program} {SITE.fullName}
            </h1>
            <p>
              Học linh hoạt, tra cứu thông tin nhanh chóng và được hỗ trợ tận
              tình bởi trợ lý ảo cùng đội ngũ cố vấn học tập.
            </p>
            <div className="hero-actions">
              <a href="#tuyen-sinh" className="btn btn-white btn-lg">
                Tìm hiểu tuyển sinh <ArrowRight size={16} />
              </a>
              <button className="btn btn-glass btn-lg" onClick={openChat}>
                <MessageCircle size={16} /> Hỏi trợ lý
              </button>
            </div>
          </div>

          <div className="hero-art" aria-hidden>
            {/* SỬA ĐỔI: Thay SVG bằng thẻ img với ảnh thật */}
            <div className="campus">
              <img
                src={campusImg}
                alt="Trường Đại học Kỹ thuật Công nghiệp"
                draggable={false}
                onDragStart={(e) => e.preventDefault()}
              />
            </div>

            {/* Vẫn giữ nguyên các thẻ lơ lửng */}
            <div className="float-chip c1">
              <GraduationCap size={16} /> Tra cứu điểm
            </div>
            <div className="float-chip c2">
              <CalendarDays size={16} /> Lịch thi
            </div>
            <div className="float-chip c3">
              <UserCheck size={16} /> Cố vấn học tập
            </div>
          </div>
        </div>
      </section>

      <section className="container feature-strip">
        {FEATURES.map((f) => (
          <div key={f.title} className="feature">
            <span className="feature-ico">
              <f.icon size={20} />
            </span>
            <div>
              <b>{f.title}</b>
              <p>{f.text}</p>
            </div>
          </div>
        ))}
      </section>

      <section id="tuyen-sinh" className="container section">
        <div className="section-head">
          <span className="eyebrow">Tuyển sinh</span>
          <h2>Thông tin tuyển sinh</h2>
          <p>
            Chọn một mục để hỏi nhanh trợ lý, hoặc xem chi tiết trong Đề án
            tuyển sinh.
          </p>
        </div>
        <div className="card-row">
          {CARDS.map((c) => (
            <button
              key={c.title}
              className={`info-card tone-${c.tone}`}
              onClick={() => ask(c.q)}
            >
              <span className="info-ico">
                <c.icon size={22} />
              </span>
              <b>{c.title}</b>
              <p>{c.text}</p>
              <span className="info-link">
                Hỏi trợ lý <ArrowRight size={14} />
              </span>
            </button>
          ))}
        </div>
      </section>

      <section id="dao-tao" className="steps-band">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Đào tạo từ xa</span>
            <h2>Lộ trình từ đăng ký đến học tập</h2>
          </div>
          <ol className="steps">
            {STEPS.map((s, i) => (
              <li key={s.t}>
                <span className="step-no">{i + 1}</span>
                <b>{s.t}</b>
                <p>{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="container cta">
        <div className="cta-box">
          <div>
            <h2>Bạn đã là sinh viên?</h2>
            <p>
              Đăng nhập để xem điểm, lịch thi, học phí và nhắn tin với cố vấn
              học tập.
            </p>
          </div>
          <Link to="/login" className="btn btn-white btn-lg">
            Vào cổng sinh viên <ArrowRight size={16} />
          </Link>
        </div>
      </section>
    </>
  );
}
