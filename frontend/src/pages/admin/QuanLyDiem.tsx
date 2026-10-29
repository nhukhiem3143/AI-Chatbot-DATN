import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, Check, FileSpreadsheet, Pencil, Percent, Search, Sigma, Users, X } from 'lucide-react'
import { useGrades } from '../../hooks/useAdmin'
import FileUploader from '../bot/FileUploader'
import StatCard from '../../components/Charts/StatCard'
import ChartCard from '../../components/Charts/ChartCard'
import { COLORS, axisTick, tooltipStyle } from '../../components/Charts/chartTheme'
import { letterOf, letterTone } from '../../utils/grade'
import './AdminPage.css'
import './QuanLyDiem.css'

const LETTERS = ['A', 'B+', 'B', 'C+', 'C', 'D+', 'D', 'F']
const LETTER_COLOR: Record<string, string> = {
  A: '#10b981', 'B+': '#34d399', B: '#2f5bea', 'C+': '#6b8cf0', C: '#f59e0b', 'D+': '#fbbf24', D: '#fb923c', F: '#f43f5e',
}

export default function QuanLyDiem() {
  const { rows, loading, update } = useGrades()
  const [q, setQ] = useState('')
  const [cls, setCls] = useState('all')
  const [course, setCourse] = useState('all')
  const [editId, setEditId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [notice, setNotice] = useState('')

  const classes = useMemo(() => [...new Set(rows.map((r) => r.className))], [rows])
  const courses = useMemo(() => [...new Set(rows.map((r) => r.course))], [rows])

  const filtered = useMemo(
    () =>
      rows.filter((r) => {
        const s = q.toLowerCase()
        return (
          (r.name.toLowerCase().includes(s) || r.studentId.toLowerCase().includes(s)) &&
          (cls === 'all' || r.className === cls) &&
          (course === 'all' || r.course === course)
        )
      }),
    [rows, q, cls, course],
  )

  const avg = filtered.length ? filtered.reduce((s, r) => s + r.score, 0) / filtered.length : 0
  const pass = filtered.filter((r) => r.score >= 4).length
  const passRate = filtered.length ? Math.round((pass / filtered.length) * 100) : 0
  const warn = filtered.filter((r) => r.score < 4).length

  const dist = LETTERS.map((l) => ({ letter: l, value: filtered.filter((r) => letterOf(r.score) === l).length }))
  const passPie = [
    { name: 'Đạt', value: pass, color: COLORS.green },
    { name: 'Không đạt', value: filtered.length - pass, color: COLORS.rose },
  ]

  const startEdit = (id: string, score: number) => { setEditId(id); setDraft(String(score)) }
  const save = async (id: string) => {
    const v = Number(draft.replace(',', '.'))
    if (Number.isNaN(v) || v < 0 || v > 10) { setNotice('Điểm phải nằm trong khoảng 0 – 10'); return }
    await update(id, Math.round(v * 10) / 10)
    setEditId(null)
    setNotice('')
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Quản lý điểm</h1>
          <p>Xem, lọc và chỉnh sửa điểm sinh viên – bot dùng dữ liệu này để trả lời</p>
        </div>
        <FileUploader accept=".xlsx,.csv" multiple={false} onFiles={(f) => setNotice(`Đã nhận tệp "${f[0].name}" (demo – chưa nhập vào hệ thống).`)}>
          <span className="btn btn-outline"><FileSpreadsheet size={16} /> Nhập từ Excel</span>
        </FileUploader>
      </div>

      {notice && <div className="alert">{notice}</div>}

      <div className="grid grid-4">
        <StatCard label="Bản ghi điểm" value={String(filtered.length)} icon={<Users size={18} />} color={COLORS.primary} sub="Theo bộ lọc hiện tại" />
        <StatCard label="Điểm trung bình" value={avg.toFixed(2)} icon={<Sigma size={18} />} color={COLORS.violet} sub="Thang điểm 10" />
        <StatCard label="Tỷ lệ đạt" value={`${passRate}%`} icon={<Percent size={18} />} color={COLORS.green} sub={`${pass}/${filtered.length} bản ghi`} />
        <StatCard label="Cần chú ý" value={String(warn)} icon={<AlertTriangle size={18} />} color={COLORS.rose} sub="Điểm dưới 4.0" />
      </div>

      <div className="grid grid-main">
        <ChartCard title="Phân bố điểm chữ" subtitle="Số sinh viên theo từng mức điểm">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={dist} margin={{ top: 10, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid stroke={COLORS.grid} vertical={false} />
              <XAxis dataKey="letter" tick={axisTick} tickLine={false} axisLine={false} />
              <YAxis tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(47,91,234,.06)' }} />
              <Bar dataKey="value" name="Sinh viên" radius={[6, 6, 0, 0]}>
                {dist.map((d) => <Cell key={d.letter} fill={LETTER_COLOR[d.letter]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Kết quả đạt / không đạt">
          <div className="donut-wrap">
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={passPie} dataKey="value" nameKey="name" innerRadius={58} outerRadius={82} paddingAngle={3} stroke="none">
                  {passPie.map((p) => <Cell key={p.name} fill={p.color} />)}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
            <div className="donut-center"><b>{passRate}%</b><small>đạt</small></div>
          </div>
        </ChartCard>
      </div>

      <div className="toolbar">
        <label className="search">
          <Search size={16} />
          <input placeholder="Tìm theo tên hoặc MSSV..." value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <select className="select" value={cls} onChange={(e) => setCls(e.target.value)}>
          <option value="all">Lớp: Tất cả</option>
          {classes.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className="select" value={course} onChange={(e) => setCourse(e.target.value)}>
          <option value="all">Môn: Tất cả</option>
          {courses.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>

      <div className="card table-card">
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr><th>MSSV</th><th>Họ tên</th><th>Lớp</th><th>Môn học</th><th>Điểm</th><th>Điểm chữ</th><th>Kết quả</th><th className="right">Sửa</th></tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={8} className="empty">Đang tải...</td></tr>}
              {filtered.map((r) => {
                const l = letterOf(r.score)
                const editing = editId === r.id
                return (
                  <tr key={r.id}>
                    <td className="mono">{r.studentId}</td>
                    <td><b>{r.name}</b></td>
                    <td>{r.className}</td>
                    <td>{r.course}</td>
                    <td>
                      {editing ? (
                        <input
                          className="score-input"
                          autoFocus
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') void save(r.id); if (e.key === 'Escape') setEditId(null) }}
                        />
                      ) : (
                        <b>{r.score.toFixed(1)}</b>
                      )}
                    </td>
                    <td><span className={`badge badge-${letterTone(l)}`}>{l}</span></td>
                    <td>{r.score >= 4 ? <span className="badge badge-green">Đạt</span> : <span className="badge badge-rose">Không đạt</span>}</td>
                    <td className="right">
                      <div className="row-actions">
                        {editing ? (
                          <>
                            <button title="Lưu" className="ok" onClick={() => save(r.id)}><Check size={16} /></button>
                            <button title="Hủy" onClick={() => setEditId(null)}><X size={16} /></button>
                          </>
                        ) : (
                          <button title="Sửa điểm" onClick={() => startEdit(r.id, r.score)}><Pencil size={16} /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
              {!loading && filtered.length === 0 && <tr><td colSpan={8} className="empty">Không có bản ghi phù hợp</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
