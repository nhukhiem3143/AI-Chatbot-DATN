import { Link } from 'react-router-dom'
import {
  Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { Award, Bell, BookOpenCheck, CalendarClock, MapPin, ShieldCheck, Sparkles } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import StatCard from '../../components/Charts/StatCard'
import ChartCard from '../../components/Charts/ChartCard'
import { COLORS, axisTick, tooltipStyle } from '../../components/Charts/chartTheme'
import { gpaTrend, notices, semesterGrades, upcomingExams } from '../../services/mockData'
import { gpaOf, letterOf } from '../../utils/grade'
import './StudentPortal.css'
import '../admin/AdminPage.css'

const scoreColor = (s: number) => (s >= 8.5 ? COLORS.green : s >= 7 ? COLORS.primary : s >= 5.5 ? COLORS.amber : COLORS.rose)

export default function StudentPortal() {
  const { user } = useAuth()
  const earned = 72
  const total = 130
  const semGpa = gpaOf(semesterGrades)
  const progress = [
    { name: 'Đã tích lũy', value: earned, color: COLORS.primary },
    { name: 'Còn lại', value: total - earned, color: '#e6ebf5' },
  ]
  const bars = semesterGrades.map((g) => ({ name: g.course.split(' ').slice(0, 3).join(' '), full: g.course, score: g.score }))

  return (
    <div className="page">
      <div className="welcome-banner">
        <div>
          <h1>Xin chào, {user?.name} 👋</h1>
          <p>Chúc bạn một ngày học tập hiệu quả. Đây là tổng quan kết quả của bạn.</p>
        </div>
        <Link to="/student/chat" className="btn btn-white"><Sparkles size={16} /> Hỏi trợ lý học vụ</Link>
      </div>

      <div className="grid grid-3">
        <StatCard label="GPA hiện tại" value="3.25" icon={<Award size={18} />} color={COLORS.primary} sub="Xếp loại Khá · thang 4" spark={gpaTrend.map((g) => g.cumulative)} />
        <StatCard label="Tín chỉ tích lũy" value={`${earned}/${total}`} icon={<BookOpenCheck size={18} />} color={COLORS.teal} sub={`${Math.round((earned / total) * 100)}% chương trình đào tạo`} spark={[12, 26, 38, 50, 62, earned]} />
        <StatCard label="Cảnh báo học vụ" value="Không" icon={<ShieldCheck size={18} />} color={COLORS.green} sub="Kết quả học tập ổn định" />
      </div>

      <div className="grid grid-main">
        <ChartCard title="Điểm học kỳ gần nhất" subtitle={`GPA học kỳ ${semGpa.toFixed(2)} · ${semesterGrades.reduce((s, g) => s + g.credits, 0)} tín chỉ`}>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={bars} margin={{ top: 10, right: 8, left: -22, bottom: 0 }}>
              <CartesianGrid stroke={COLORS.grid} vertical={false} />
              <XAxis dataKey="name" tick={{ ...axisTick, fontSize: 11 }} tickLine={false} axisLine={false} interval={0} />
              <YAxis domain={[0, 10]} tick={axisTick} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(47,91,234,.06)' }} labelFormatter={(_, p) => p?.[0]?.payload?.full} formatter={(v: number) => [`${v} (${letterOf(v)})`, 'Điểm']} />
              <Bar dataKey="score" radius={[6, 6, 0, 0]}>
                {bars.map((b) => <Cell key={b.full} fill={scoreColor(b.score)} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Lịch thi sắp tới" subtitle="Nhớ mang thẻ sinh viên">
          <div className="exam-list">
            {upcomingExams.map((e) => (
              <div key={e.course} className="exam-item">
                <span className="exam-date">
                  <b>{e.date.slice(0, 2)}</b>
                  <small>Th{e.date.slice(3, 5)}</small>
                </span>
                <div>
                  <b>{e.course}</b>
                  <small><CalendarClock size={12} /> {e.time} · <MapPin size={12} /> {e.room}</small>
                </div>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      <div className="grid grid-3-wide">
        <ChartCard title="Xu hướng GPA" subtitle="Theo từng học kỳ" className="span-2">
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={gpaTrend} margin={{ top: 10, right: 8, left: -22, bottom: 0 }}>
              <CartesianGrid stroke={COLORS.grid} vertical={false} />
              <XAxis dataKey="term" tick={axisTick} tickLine={false} axisLine={false} />
              <YAxis domain={[2.5, 4]} tick={axisTick} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Line type="monotone" dataKey="semester" name="GPA học kỳ" stroke={COLORS.violet} strokeWidth={2.5} dot={{ r: 3.5 }} />
              <Line type="monotone" dataKey="cumulative" name="GPA tích lũy" stroke={COLORS.primary} strokeWidth={2.5} dot={{ r: 3.5 }} />
            </LineChart>
          </ResponsiveContainer>
          <div className="legend">
            <span><i style={{ background: COLORS.violet }} /> GPA học kỳ</span>
            <span><i style={{ background: COLORS.primary }} /> GPA tích lũy</span>
          </div>
        </ChartCard>

        <ChartCard title="Tiến độ chương trình">
          <div className="donut-wrap">
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={progress} dataKey="value" innerRadius={60} outerRadius={84} startAngle={90} endAngle={-270} stroke="none">
                  {progress.map((p) => <Cell key={p.name} fill={p.color} />)}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => `${v} tín chỉ`} />
              </PieChart>
            </ResponsiveContainer>
            <div className="donut-center"><b>{Math.round((earned / total) * 100)}%</b><small>hoàn thành</small></div>
          </div>
        </ChartCard>
      </div>

      <section className="card">
        <div className="chart-head"><div><h3>Thông báo mới</h3><p>Từ nhà trường và phòng đào tạo</p></div></div>
        <div className="notice-list">
          {notices.map((n) => (
            <div key={n.id} className={`notice notice-${n.tone}`}>
              <span className="notice-ico"><Bell size={16} /></span>
              <div>
                <b>{n.title}</b>
                <p>{n.body}</p>
              </div>
              <small>{n.time}</small>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
