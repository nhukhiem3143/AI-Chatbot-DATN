import { useState } from 'react'
import { ThumbsDown, MessageSquare, Clock, Search } from 'lucide-react'
import { useFeedbacks } from '../../hooks/useAdmin'
import './AdminPage.css'

export default function AdminFeedbackPage() {
  const { feedbacks, loading } = useFeedbacks()
  const [search, setSearch] = useState('')

  const filtered = feedbacks.filter(f => 
    (f.user_question && f.user_question.toLowerCase().includes(search.toLowerCase())) ||
    (f.bot_answer && f.bot_answer.toLowerCase().includes(search.toLowerCase()))
  )

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Đánh giá của người dùng</h1>
          <p>Xem lại các câu trả lời bị đánh giá 👎 để cải thiện chất lượng Bot</p>
        </div>
      </div>

      <div className="toolbar" style={{ marginBottom: 20 }}>
        <label className="search">
          <Search size={16} />
          <input 
            placeholder="Tìm theo câu hỏi hoặc câu trả lời..." 
            value={search} 
            onChange={(e) => setSearch(e.target.value)} 
          />
        </label>
      </div>

      {loading ? (
        <div className="empty" style={{ padding: 40, textAlign: 'center' }}>Đang tải dữ liệu...</div>
      ) : filtered.length === 0 ? (
        <div className="empty" style={{ padding: 40, textAlign: 'center' }}>Tuyệt vời! Chưa có câu trả lời nào bị đánh giá không tốt.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {filtered.map((item) => (
            <div key={item.feedback_id} className="card" style={{ padding: 20, borderLeft: '4px solid var(--rose)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
                <span className="badge badge-rose" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <ThumbsDown size={14} /> Không hài lòng
                </span>
                <span style={{ fontSize: 13, color: 'var(--muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Clock size={14} /> {new Date(item.answer_time).toLocaleString('vi-VN')}
                </span>
              </div>

              {/* Câu hỏi của User */}
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--muted)', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <MessageSquare size={14} /> Sinh viên hỏi:
                </div>
                <div style={{ background: 'var(--bg-subtle)', padding: '12px 16px', borderRadius: 8, fontSize: 14 }}>
                  {item.user_question || <i>(Không tìm thấy câu hỏi)</i>}
                </div>
              </div>

              {/* Câu trả lời của Bot */}
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--rose)', marginBottom: 6 }}>
                  Bot đã trả lời:
                </div>
                <div style={{ background: '#fff1f2', border: '1px solid #fecdd3', padding: '12px 16px', borderRadius: 8, fontSize: 14, whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>
                  {item.bot_answer}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}