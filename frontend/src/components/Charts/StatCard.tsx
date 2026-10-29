import type { ReactNode } from 'react'
import { Area, AreaChart, ResponsiveContainer, YAxis } from 'recharts'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'

interface Props {
  label: string
  value: string
  icon: ReactNode
  color: string
  /** Mức tăng/giảm (%) so với kỳ trước */
  delta?: number
  /** Dòng phụ khi không có delta */
  sub?: string
  spark?: number[]
}

/** Thẻ số liệu có icon màu + đường sparkline nhỏ. */
export default function StatCard({ label, value, icon, color, delta, sub, spark }: Props) {
  const data = spark?.map((v, i) => ({ i, v }))
  const gid = `spark-${label.replace(/\W/g, '')}`
  return (
    <div className="stat-card" style={{ ['--c' as string]: color }}>
      <div className="stat-top">
        <span className="stat-icon">{icon}</span>
        <span className="stat-label">{label}</span>
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-bottom">
        {delta !== undefined ? (
          <span className={`stat-delta ${delta >= 0 ? 'up' : 'down'}`}>
            {delta >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
            {Math.abs(delta)}%
            <small> so với hôm qua</small>
          </span>
        ) : (
          <span className="stat-sub">{sub}</span>
        )}
      </div>
      {data && (
        <div className="stat-spark">
          <ResponsiveContainer width="100%" height={44}>
            <AreaChart data={data} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
              <YAxis hide domain={['dataMin', 'dataMax']} />
              <defs>
                <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={color} stopOpacity={0} />
                </linearGradient>
              </defs>
              <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2} fill={`url(#${gid})`} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  )
}
