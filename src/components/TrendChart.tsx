import type { ExamRecord } from '../types'

interface TrendChartProps {
  exams: ExamRecord[]
}

export default function TrendChart({ exams }: TrendChartProps) {
  const sorted = [...exams].sort((a, b) => a.visitNumber - b.visitNumber).slice(-10)
  const values: number[] = []
  sorted.forEach((e) => {
    if (e.left?.volumeCm3) values.push(e.left.volumeCm3)
    if (e.right?.volumeCm3) values.push(e.right.volumeCm3)
  })

  if (sorted.length === 0 || values.length === 0) {
    return (
      <div className="empty-box">
        ยังไม่มีข้อมูลปริมาตรขาเพียงพอสำหรับสร้างกราฟแนวโน้ม
      </div>
    )
  }

  const w = 680
  const h = 220
  const padL = 62
  const padR = 26
  const padT = 22
  const padB = 40

  const minV = Math.floor(Math.min(...values) * 0.92)
  const maxV = Math.ceil(Math.max(...values) * 1.06)
  const spanV = Math.max(10, maxV - minV)

  const xAt = (i: number) =>
    sorted.length === 1
      ? (padL + w - padR) / 2
      : padL + (i / (sorted.length - 1)) * (w - padL - padR)
  const yAt = (v: number) => padT + (1 - (v - minV) / spanV) * (h - padT - padB)

  const yTicks = [0, 0.33, 0.66, 1].map((t) => Math.round(minV + t * spanV))

  const leftPts = sorted
    .map((e, i) => (e.left?.volumeCm3 ? { x: xAt(i), y: yAt(e.left.volumeCm3), v: e.left.volumeCm3 } : null))
    .filter((p): p is { x: number; y: number; v: number } => p !== null)

  const rightPts = sorted
    .map((e, i) => (e.right?.volumeCm3 ? { x: xAt(i), y: yAt(e.right.volumeCm3), v: e.right.volumeCm3 } : null))
    .filter((p): p is { x: number; y: number; v: number } => p !== null)

  return (
    <div className="trend-chart-box">
      <div className="row-between" style={{ marginBottom: 8 }}>
        <strong>แนวโน้มปริมาตรขา (10 ครั้งล่าสุด — cm³)</strong>
        <div className="legend-row">
          <span className="legend-item">
            <span className="legend-dot" style={{ background: '#0f766e' }} /> ขาซ้าย
          </span>
          <span className="legend-item">
            <span className="legend-dot" style={{ background: '#2563eb' }} /> ขาขวา
          </span>
        </div>
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="trend-svg" role="img" aria-label="กราฟแนวโน้มปริมาตรขา">
        {yTicks.map((tv) => {
          const y = yAt(tv)
          return (
            <g key={tv}>
              <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="#e2e8f0" strokeDasharray="4 4" />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#64748b">
                {tv}
              </text>
            </g>
          )
        })}

        <line x1={padL} y1={h - padB} x2={w - padR} y2={h - padB} stroke="#94a3b8" />

        {leftPts.length > 1 && (
          <polyline
            fill="none"
            stroke="#0f766e"
            strokeWidth="2.5"
            points={leftPts.map((p) => `${p.x},${p.y}`).join(' ')}
          />
        )}
        {rightPts.length > 1 && (
          <polyline
            fill="none"
            stroke="#2563eb"
            strokeWidth="2.5"
            points={rightPts.map((p) => `${p.x},${p.y}`).join(' ')}
          />
        )}

        {leftPts.map((p, idx) => (
          <g key={`l-${idx}`}>
            <circle cx={p.x} cy={p.y} r="4.5" fill="#0f766e" />
            <text x={p.x} y={p.y - 10} textAnchor="middle" fontSize="11" fontWeight="600" fill="#0f766e">
              {p.v.toFixed(0)}
            </text>
          </g>
        ))}

        {rightPts.map((p, idx) => (
          <g key={`r-${idx}`}>
            <circle cx={p.x} cy={p.y} r="4.5" fill="#2563eb" />
            <text x={p.x} y={p.y + 18} textAnchor="middle" fontSize="11" fontWeight="600" fill="#2563eb">
              {p.v.toFixed(0)}
            </text>
          </g>
        ))}

        {sorted.map((e, i) => (
          <text key={e.id} x={xAt(i)} y={h - 14} textAnchor="middle" fontSize="11" fill="#475569">
            ครั้งที่ {e.visitNumber} ({e.date.slice(5)})
          </text>
        ))}
      </svg>
    </div>
  )
}
