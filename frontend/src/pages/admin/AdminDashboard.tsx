import { useMemo, useState } from 'react'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart,
  PolarAngleAxis, RadialBar, RadialBarChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { Activity, Headset, MessageSquare, Users, Zap } from 'lucide-react'
import { useDashboard } from '../../hooks/useAdmin'
import StatCard from '../../components/Charts/StatCard'
import ChartCard from '../../components/Charts/ChartCard'
import { COLORS, PALETTE, axisTick, tooltipStyle } from '../../components/Charts/chartTheme'
import './AdminPage.css'

const statusText = { ok: 'Hoạt động', warn: 'Chậm', down: 'Gián đoạn' } as const

export default function AdminDashboard() {
  const { data, loading } = useDashboard()
  const [range, setRange] = useState<7 | 14>(14)

  const daily = useMemo(() => (data ? data.daily.slice(-range) : []), [data, range])

  if (loading || !data) {
    return <div className="page"><div className="page-loading">Đang tải số liệu...</div></div>
  }

  const last = data.daily[data.daily.length - 1]
  const prev = data.daily[data.daily.length - 2]
  const pct = (a: number, b: number) => Math.round(((a - b) / b) * 1000) / 10
  const botRate = Math.round((last.botAnswered / last.questions) * 100)
  const peak = Math.max(...data.hours.map((h) => h.value))
  const topicCount = data.topics.length

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Dashboard</h1>
          <p>Theo dõi hoạt động của chatbot trong thời gian thực</p>
        </div>
        <div className="seg">
          <button className={range === 7 ? 'on' : ''} onClick={() => setRange(7)}>7 ngày</button>
          <button className={range === 14 ? 'on' : ''} onClick={() => setRange(14)}>14 ngày</button>
        </div>
      </div>

      <div className="grid grid-4">
        <StatCard
          label="Câu hỏi hôm nay" value={last.questions.toLocaleString('vi-VN')}
          icon={<MessageSquare size={18} />} color={COLORS.primary}
          delta={pct(last.questions, prev.questions)} spark={data.daily.map((d) => d.questions)}
        />
        <StatCard
          label="Bot trả lời được" value={`${botRate}%`}
          icon={<Zap size={18} />} color={COLORS.teal}
          delta={pct(last.botAnswered / last.questions, prev.botAnswered / prev.questions)}
          spark={data.daily.map((d) => Math.round((d.botAnswered / d.questions) * 100))}
        />
        <StatCard
          label="Chuyển cố vấn" value={String(last.escalated)}
          icon={<Headset size={18} />} color={COLORS.amber}
          delta={pct(last.escalated, prev.escalated)} spark={data.daily.map((d) => d.escalated)}
        />
        <StatCard
          label="Đang online" value={String(data.online)}
          icon={<Users size={18} />} color={COLORS.violet}
          sub="Phiên chat đang hoạt động" spark={[90, 110, 100, 130, 120, 150, data.online]}
        />
      </div>

      <div className="grid grid-main">
        <ChartCard title="Lượt hỏi theo ngày" subtitle="Tổng câu hỏi và phần bot tự trả lời">
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={daily} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="gQ" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={COLORS.primary} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={COLORS.primary} stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="gB" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={COLORS.teal} stopOpacity={0.4} />
                  <stop offset="100%" stopColor={COLORS.teal} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={COLORS.grid} vertical={false} />
              <XAxis dataKey="date" tick={axisTick} tickLine={false} axisLine={false} />
              <YAxis tick={axisTick} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Area type="monotone" dataKey="questions" name="Tổng câu hỏi" stroke={COLORS.primary} strokeWidth={2.5} fill="url(#gQ)" />
              <Area type="monotone" dataKey="botAnswered" name="Bot trả lời" stroke={COLORS.teal} strokeWidth={2.5} fill="url(#gB)" />
            </AreaChart>
          </ResponsiveContainer>
          <div className="legend">
            <span><i style={{ background: COLORS.primary }} /> Tổng câu hỏi</span>
            <span><i style={{ background: COLORS.teal }} /> Bot trả lời</span>
          </div>
        </ChartCard>

        <ChartCard title="Chủ đề hỏi nhiều" subtitle="Tỷ trọng theo nhóm câu hỏi">
          <div className="donut-wrap">
            <ResponsiveContainer width="100%" height={190}>
              <PieChart>
                <Pie data={data.topics} dataKey="value" nameKey="name" innerRadius={58} outerRadius={84} paddingAngle={3} stroke="none">
                  {data.topics.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => `${v}%`} />
              </PieChart>
            </ResponsiveContainer>
            <div className="donut-center"><b>{topicCount}</b><small>nhóm</small></div>
          </div>
          <ul className="topic-list">
            {data.topics.map((t, i) => (
              <li key={t.name}>
                <i style={{ background: PALETTE[i % PALETTE.length] }} />
                <span>{t.name}</span>
                <b>{t.value}%</b>
              </li>
            ))}
          </ul>
        </ChartCard>
      </div>

      <div className="grid grid-main">
        <ChartCard title="Lượt hỏi theo khung giờ" subtitle="Giờ cao điểm được tô đậm">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={data.hours} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid stroke={COLORS.grid} vertical={false} />
              <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={false} interval={0} />
              <YAxis tick={axisTick} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(47,91,234,.06)' }} />
              <Bar dataKey="value" name="Lượt hỏi" radius={[6, 6, 0, 0]}>
                {data.hours.map((h) => (
                  <Cell key={h.label} fill={h.value === peak ? COLORS.primary : '#b9c8f5'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Mức hữu ích" subtitle="Tỷ lệ phản hồi tích cực từ người dùng">
          <div className="donut-wrap">
            <ResponsiveContainer width="100%" height={200}>
              <RadialBarChart innerRadius="72%" outerRadius="100%" data={[{ v: data.helpfulRate }]} startAngle={90} endAngle={-270}>
                <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                <RadialBar dataKey="v" cornerRadius={12} background={{ fill: '#eef2f9' }} fill={COLORS.green} />
              </RadialBarChart>
            </ResponsiveContainer>
            <div className="donut-center"><b>{data.helpfulRate}%</b><small>hữu ích</small></div>
          </div>
        </ChartCard>
      </div>

      <div className="grid grid-main">
        <ChartCard title="Thời gian phản hồi trung bình" subtitle="Mili giây theo ngày">
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={daily} margin={{ top: 10, right: 8, left: -8, bottom: 0 }}>
              <CartesianGrid stroke={COLORS.grid} vertical={false} />
              <XAxis dataKey="date" tick={axisTick} tickLine={false} axisLine={false} />
              <YAxis tick={axisTick} tickLine={false} axisLine={false} domain={['dataMin - 100', 'dataMax + 100']} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => `${v} ms`} />
              <Line type="monotone" dataKey="avgMs" name="Phản hồi" stroke={COLORS.violet} strokeWidth={2.5} dot={{ r: 3, fill: COLORS.violet }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Tình trạng dịch vụ" subtitle="Giám sát các microservice">
          <div className="svc-list">
            {data.services.map((s) => (
              <div key={s.name} className="svc">
                <span className={`svc-dot ${s.status}`} />
                <div className="svc-main">
                  <b><Activity size={13} /> {s.name}</b>
                  <small>{s.note}</small>
                </div>
                <div className="svc-meta">
                  <span className={`badge badge-${s.status === 'ok' ? 'green' : s.status === 'warn' ? 'amber' : 'rose'}`}>
                    {statusText[s.status]}
                  </span>
                  <small>{s.latency} ms · {s.uptime}%</small>
                </div>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>
    </div>
  )
}
