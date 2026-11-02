import { CalendarClock, MapPin } from 'lucide-react'
import type { CardData } from '../../types'
import { gpaOf, letterOf, letterTone } from '../../utils/grade'

export default function DataCard({ card }: { card: CardData }) {
  if (card.type === 'grades') {
    const gpa = gpaOf(card.rows)
    return (
      <div className="dcard">
        <div className="dcard-head">
          <b>{card.title}</b>
          <span className="badge badge-blue">GPA {gpa.toFixed(2)}</span>
        </div>
        <table className="dcard-table">
          <thead>
            <tr><th>Môn học</th><th>TC</th><th>Điểm</th><th>Chữ</th></tr>
          </thead>
          <tbody>
            {card.rows.map((r) => {
              const l = letterOf(r.score)
              return (
                <tr key={r.course}>
                  <td>{r.course}</td>
                  <td>{r.credits}</td>
                  <td><b>{r.score.toFixed(1)}</b></td>
                  <td><span className={`badge badge-${letterTone(l)}`}>{l}</span></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    )
  }

  if (card.type === 'exams') {
    return (
      <div className="dcard">
        <div className="dcard-head"><b>Lịch thi sắp tới</b></div>
        <div className="dcard-list">
          {card.items.map((e) => (
            <div key={e.course} className="dcard-exam">
              <span className="dcard-exam-ico"><CalendarClock size={16} /></span>
              <div>
                <b>{e.course}</b>
                <small>{e.date} · {e.time}</small>
              </div>
              <span className="badge badge-gray"><MapPin size={12} /> {e.room}</span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  const pct = Math.round((card.earned / card.total) * 100)
  return (
    <div className="dcard">
      <div className="dcard-head">
        <b>Tiến độ tín chỉ</b>
        <span className="badge badge-green">{pct}%</span>
      </div>
      <div className="progress"><i style={{ width: `${pct}%` }} /></div>
      <div className="dcard-foot">
        <span>Đã tích lũy <b>{card.earned}</b> / {card.total} tín chỉ</span>
        <span>{card.debts.length ? `Còn nợ: ${card.debts.join(', ')}` : 'Không nợ môn'}</span>
      </div>
    </div>
  )
}
