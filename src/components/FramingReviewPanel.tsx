import { AlertTriangle, CheckCircle2, Play, RotateCcw, XCircle } from 'lucide-react'
import type { FramingReport } from '../types'
import { computeEnabled, getPrepImageUrl } from '../services/computeClient'

interface FramingReviewPanelProps {
  jobId: string
  framing: FramingReport
  busy: boolean
  onContinue: (strict: boolean) => void
  onRetake: () => void
}

export default function FramingReviewPanel({
  jobId,
  framing,
  busy,
  onContinue,
  onRetake,
}: FramingReviewPanelProps) {
  const usable = framing.usable ?? framing.all_passed ?? false
  const frames = framing.frames ?? []

  return (
    <div className="card framing-card">
      <div className="row-between">
        <div>
          <h3>ผลการตรวจสอบภาพ Stage 0 (Framing Gate)</h3>
          <p className="muted-sm">
            ตรวจสอบการมองเห็นลูกบาศก์อ้างอิง ArUco 10 ซม. และกรอบภาพก่อนส่งเข้าโมเดล VGGT-1B
          </p>
        </div>
        <span className={`status-badge ${usable ? 'badge-ok' : 'badge-warn'}`}>
          {usable ? 'พร้อมคำนวณ (Usable)' : 'พบภาพไม่ผ่านเกณฑ์'}
        </span>
      </div>

      <div className="kpi-row">
        <div className="kpi-mini">
          <span className="muted-sm">รูปที่ส่งตรวจ</span>
          <strong>{framing.submitted} รูป</strong>
        </div>
        <div className="kpi-mini">
          <span className="muted-sm">ใช้ได้ (Accepted)</span>
          <strong>{framing.accepted} รูป</strong>
        </div>
        <div className="kpi-mini">
          <span className="muted-sm">คำเตือน (Warning)</span>
          <strong>{framing.warnings ?? 0} รูป</strong>
        </div>
        <div className="kpi-mini">
          <span className="muted-sm">ถูกคัดออก (Rejected)</span>
          <strong>{framing.rejected ?? 0} รูป</strong>
        </div>
      </div>

      {frames.length > 0 && (
        <div className="framing-grid">
          {frames.map((fr) => {
            const imgUrl = computeEnabled && fr.overlay ? getPrepImageUrl(jobId, fr.overlay) : ''
            return (
              <div key={fr.index} className={`frame-item frame-${fr.verdict.toLowerCase()}`}>
                <div className="frame-head">
                  <span>
                    #{fr.index} {fr.filename}
                  </span>
                  {fr.verdict === 'PASS' && <CheckCircle2 size={15} className="icon-ok" />}
                  {fr.verdict === 'WARNING' && <AlertTriangle size={15} className="icon-warn" />}
                  {fr.verdict === 'REJECTED' && <XCircle size={15} className="icon-err" />}
                </div>
                {imgUrl && <img src={imgUrl} alt={fr.filename} className="frame-overlay-img" />}
                {fr.reason && <div className="frame-reason">{fr.reason}</div>}
              </div>
            )
          })}
        </div>
      )}

      <div className="row-wrap">
        {usable ? (
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => onContinue(true)}
          >
            <Play size={16} />
            <span>ดำเนินการสร้างโมเดล 3 มิติ (Stages 1–6)</span>
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-warn"
            disabled={busy}
            onClick={() => onContinue(false)}
          >
            <AlertTriangle size={16} />
            <span>ยืนยันดำเนินการต่อแม้มีภาพถูกคัดออก (strict: false)</span>
          </button>
        )}

        <button type="button" className="btn btn-ghost" disabled={busy} onClick={onRetake}>
          <RotateCcw size={16} />
          <span>ถ่าย/เลือกรูปใหม่</span>
        </button>
      </div>
    </div>
  )
}
