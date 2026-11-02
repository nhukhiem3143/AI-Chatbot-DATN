import { useState } from 'react'
import { Line, LineChart, ResponsiveContainer, Tooltip, YAxis } from 'recharts'
import { Bot, CheckCheck, Hand, Send, Sparkles, Undo2 } from 'lucide-react'
import { useTickets } from '../../hooks/useAdmin'
import { COLORS, tooltipStyle } from '../../components/Charts/chartTheme'
import type { TicketStatus } from '../../types'
import './AdvisorInbox.css'

const TABS: { key: TicketStatus; label: string }[] = [
  { key: 'new', label: 'Cần trả lời' },
  { key: 'doing', label: 'Đang xử lý' },
  { key: 'done', label: 'Đã xong' },
]
const reasonTone = (r: string) => (r.includes('Cảnh báo') ? 'rose' : r.includes('Bot') ? 'amber' : 'blue')

export default function AdvisorInbox() {
  const { tickets, patch } = useTickets()
  const [tab, setTab] = useState<TicketStatus>('new')
  const [selId, setSelId] = useState<string>('t1')
  const [reply, setReply] = useState<Record<string, string>>({})

  const list = tickets.filter((t) => t.status === tab)
  const sel = tickets.find((t) => t.id === selId) ?? list[0]
  const count = (s: TicketStatus) => tickets.filter((t) => t.status === s).length
  const draft = sel ? reply[sel.id] ?? sel.draft : ''

  const takeOver = () => sel && patch(sel.id, (t) => ({ ...t, status: 'doing' }))
  const giveBack = () => { if (!sel) return; patch(sel.id, (t) => ({ ...t, status: 'done' })); setTab('done') }
  const send = () => {
    if (!sel || !draft.trim()) return
    patch(sel.id, (t) => ({ ...t, status: 'doing', draft: '', messages: [...t.messages, { from: 'advisor', text: draft.trim() }] }))
    setReply((r) => ({ ...r, [sel.id]: '' }))
    setTab('doing')
  }

  return (
    <div className="inbox">
      <aside className="inbox-list">
        <h2>Hộp thư cố vấn</h2>
        <div className="inbox-tabs">
          {TABS.map((t) => (
            <button key={t.key} className={tab === t.key ? 'on' : ''} onClick={() => setTab(t.key)}>
              {t.label} <em>{count(t.key)}</em>
            </button>
          ))}
        </div>
        <div className="inbox-items">
          {list.length === 0 && <div className="empty">Không có yêu cầu nào</div>}
          {list.map((t) => (
            <button key={t.id} className={`ticket ${sel?.id === t.id ? 'on' : ''}`} onClick={() => setSelId(t.id)}>
              <span className="avatar sm">{t.student.split(' ').slice(-1)[0][0]}</span>
              <div>
                <b>{t.student}</b>
                <small><span className={`dot dot-${reasonTone(t.reason)}`} /> {t.reason} · {t.ago}</small>
              </div>
            </button>
          ))}
        </div>
      </aside>

      {sel ? (
        <section className="inbox-thread">
          <header>
            <div>
              <b>{sel.student}</b>
              <small>{sel.reason} · {sel.ago} trước</small>
            </div>
            {sel.status === 'new' && <button className="btn btn-primary" onClick={takeOver}><Hand size={16} /> Tiếp quản</button>}
            {sel.status === 'doing' && <span className="badge badge-amber">Đang xử lý</span>}
            {sel.status === 'done' && <span className="badge badge-green"><CheckCheck size={13} /> Đã xong</span>}
          </header>

          <div className="thread-body">
            {sel.messages.map((m, i) => (
              <div key={i} className={`tmsg tmsg-${m.from}`}>
                {m.from === 'bot' && <span className="tmsg-who"><Bot size={13} /> Bot</span>}
                {m.from === 'advisor' && <span className="tmsg-who">Bạn</span>}
                <div className="tmsg-bubble">{m.text}</div>
              </div>
            ))}
          </div>

          {sel.status !== 'done' && (
            <div className="ai-draft">
              <div className="ai-draft-head"><Sparkles size={14} /> Gợi ý từ AI (chỉnh sửa trước khi gửi)</div>
              <textarea
                rows={4}
                value={draft}
                placeholder="Soạn câu trả lời..."
                onChange={(e) => setReply((r) => ({ ...r, [sel.id]: e.target.value }))}
              />
              <div className="ai-draft-actions">
                <button className="btn btn-primary" onClick={send} disabled={!draft.trim()}><Send size={15} /> Gửi</button>
                <button className="btn btn-outline" onClick={giveBack}><Undo2 size={15} /> Trả lại cho bot</button>
              </div>
            </div>
          )}
        </section>
      ) : (
        <section className="inbox-thread inbox-empty">Chọn một yêu cầu để xem</section>
      )}

      {sel && (
        <aside className="inbox-profile">
          <h3>Hồ sơ sinh viên</h3>
          <dl>
            <div><dt>GPA</dt><dd>{sel.profile.gpa.toFixed(2)}</dd></div>
            <div><dt>Tín chỉ</dt><dd>{sel.profile.credits}</dd></div>
            <div><dt>Môn nợ</dt><dd>{sel.profile.debts}</dd></div>
            <div>
              <dt>Cảnh báo</dt>
              <dd><span className={`badge badge-${sel.profile.warning === 'Không' ? 'green' : 'rose'}`}>{sel.profile.warning}</span></dd>
            </div>
          </dl>
          <div className="mini-chart">
            <small>Xu hướng GPA</small>
            <ResponsiveContainer width="100%" height={80}>
              <LineChart data={sel.profile.gpaHistory.map((v, i) => ({ i: i + 1, v }))} margin={{ top: 6, right: 6, left: 6, bottom: 0 }}>
                <YAxis hide domain={['dataMin - 0.3', 'dataMax + 0.3']} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [v, 'GPA']} labelFormatter={(l) => `Kỳ ${l}`} />
                <Line type="monotone" dataKey="v" stroke={sel.profile.gpa < 2.5 ? COLORS.rose : COLORS.primary} strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <label className="note-label">Ghi chú nội bộ</label>
          <textarea
            className="note-area"
            rows={5}
            placeholder="Ghi chú chỉ cố vấn nhìn thấy..."
            value={sel.note}
            onChange={(e) => patch(sel.id, (t) => ({ ...t, note: e.target.value }))}
          />
        </aside>
      )}
    </div>
  )
}
