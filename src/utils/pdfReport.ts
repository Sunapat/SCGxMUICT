import type { ExamRecord, Patient, User } from '../types'

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function buildTrendSvg(exams: ExamRecord[]): string {
  const sorted = [...exams].sort((a, b) => a.visitNumber - b.visitNumber)
  if (sorted.length < 2) return ''

  const w = 640
  const h = 190
  const padL = 54
  const padR = 20
  const padT = 18
  const padB = 34

  const values: number[] = []
  sorted.forEach((e) => {
    if (e.left?.volumeCm3) values.push(e.left.volumeCm3)
    if (e.right?.volumeCm3) values.push(e.right.volumeCm3)
  })
  if (values.length === 0) return ''

  const minV = Math.floor(Math.min(...values) * 0.92)
  const maxV = Math.ceil(Math.max(...values) * 1.06)
  const spanV = Math.max(1, maxV - minV)

  const xAt = (i: number) =>
    padL + (i / Math.max(1, sorted.length - 1)) * (w - padL - padR)
  const yAt = (v: number) =>
    padT + (1 - (v - minV) / spanV) * (h - padT - padB)

  const buildSeries = (side: 'left' | 'right', color: string) => {
    const pts = sorted
      .map((e, i) => {
        const v = side === 'left' ? e.left?.volumeCm3 : e.right?.volumeCm3
        return v ? { x: xAt(i), y: yAt(v), v } : null
      })
      .filter((p): p is { x: number; y: number; v: number } => p !== null)

    if (pts.length === 0) return ''
    const polyline = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
    const dots = pts
      .map(
        (p) =>
          `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" fill="${color}" />` +
          `<text x="${p.x.toFixed(1)}" y="${(p.y - 8).toFixed(1)}" text-anchor="middle" font-size="10" fill="#1e293b">${p.v.toFixed(0)}</text>`,
      )
      .join('')
    return `<polyline fill="none" stroke="${color}" stroke-width="2.5" points="${polyline}" />${dots}`
  }

  const xLabels = sorted
    .map(
      (e, i) =>
        `<text x="${xAt(i).toFixed(1)}" y="${h - 10}" text-anchor="middle" font-size="10" fill="#475569">ครั้งที่ ${e.visitNumber} (${e.date})</text>`,
    )
    .join('')

  return `
    <div style="margin:14px 0;">
      <div style="font-size:13px;font-weight:600;margin-bottom:6px;color:#0f172a;">กราฟแนวโน้มปริมาตรขา (cm³)</div>
      <svg viewBox="0 0 ${w} ${h}" width="100%" height="190" style="border:1px solid #cbd5e1;border-radius:8px;background:#fff;">
        <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${h - padB}" stroke="#94a3b8" />
        <line x1="${padL}" y1="${h - padB}" x2="${w - padR}" y2="${h - padB}" stroke="#94a3b8" />
        <text x="${padL - 8}" y="${padT + 4}" text-anchor="end" font-size="10" fill="#64748b">${maxV}</text>
        <text x="${padL - 8}" y="${h - padB}" text-anchor="end" font-size="10" fill="#64748b">${minV}</text>
        ${buildSeries('left', '#0f766e')}
        ${buildSeries('right', '#2563eb')}
        ${xLabels}
      </svg>
      <div style="display:flex;gap:16px;font-size:11px;color:#475569;margin-top:4px;">
        <span><strong style="color:#0f766e;">●</strong> ขาซ้าย (Left)</span>
        <span><strong style="color:#2563eb;">●</strong> ขาขวา (Right)</span>
      </div>
    </div>
  `
}

/**
 * Generates an A4 clinical report with native HarfBuzz Thai typography, vector SVG trend chart,
 * and embedded WebGL 3D snapshots, then opens the browser's Print / Save-as-PDF dialog.
 */
export function openClinicalPdfReport(params: {
  patient: Patient
  exams: ExamRecord[]
  doctor: User
  snapshotDataUrl?: string | null
}): void {
  const { patient, exams, doctor, snapshotDataUrl } = params
  const sorted = [...exams].sort((a, b) => a.visitNumber - b.visitNumber)
  const generatedAt = new Date().toLocaleString('th-TH')

  const rowsHtml = sorted
    .map((e) => {
      const volText = [
        e.left?.volumeCm3 ? `ซ้าย: ${e.left.volumeCm3.toFixed(1)} cm³ (${(e.left.volumeCm3 / 1000).toFixed(2)} L)` : null,
        e.right?.volumeCm3 ? `ขวา: ${e.right.volumeCm3.toFixed(1)} cm³ (${(e.right.volumeCm3 / 1000).toFixed(2)} L)` : null,
      ]
        .filter(Boolean)
        .join('<br/>')

      const circText = [
        e.left?.circumferenceCm ? `ซ้าย: ${e.left.circumferenceCm.toFixed(1)} cm` : null,
        e.right?.circumferenceCm ? `ขวา: ${e.right.circumferenceCm.toFixed(1)} cm` : null,
      ]
        .filter(Boolean)
        .join('<br/>')

      return `
        <tr>
          <td style="text-align:center;">${e.visitNumber}</td>
          <td>${escapeHtml(e.date)}</td>
          <td>${escapeHtml(e.symptomSummary || '-')}</td>
          <td>${circText || '-'}</td>
          <td>${volText || '-'}</td>
          <td>${escapeHtml(e.notes || '-')}</td>
        </tr>
      `
    })
    .join('')

  const snapshotBlock = snapshotDataUrl
    ? `
      <div style="margin:14px 0;display:flex;gap:16px;align-items:center;border:1px solid #cbd5e1;border-radius:8px;padding:12px;">
        <img src="${snapshotDataUrl}" alt="3D Leg Model Snapshot" style="width:220px;height:170px;object-fit:contain;border-radius:6px;background:#f1f5f9;" />
        <div style="font-size:12px;color:#334155;line-height:1.6;">
          <div style="font-weight:700;font-size:13px;color:#0f172a;margin-bottom:4px;">ภาพจำลองโมเดลขา 3 มิติ (3D Reconstruction Snapshot)</div>
          <div>สร้างจากระบบวัดปริมาตรขา 3 มิติ (SCG x MUICT Pipeline) โดยอ้างอิงสเกลลูกบาศก์ ArUco ขนาด 10×10×10 ซม. และยืนยันระนาบตัด (Cutting Plane) โดยแพทย์ผู้ตรวจแล้ว</div>
        </div>
      </div>
    `
    : ''

  const html = `<!doctype html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <title>รายงานผลการตรวจวัดปริมาตรขา — ${escapeHtml(patient.id)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;600;700&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4; margin: 14mm; }
    body { font-family: 'Noto Sans Thai', system-ui, sans-serif; color: #0f172a; margin: 0; font-size: 12.5px; line-height: 1.5; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f766e; padding-bottom: 10px; margin-bottom: 14px; }
    .title { font-size: 18px; font-weight: 700; color: #0f766e; }
    .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 18px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; margin-bottom: 14px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th, td { border: 1px solid #cbd5e1; padding: 7px 8px; vertical-align: top; text-align: left; }
    th { background: #f1f5f9; font-weight: 600; }
    .footer { margin-top: 22px; display: flex; justify-content: space-between; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 8px; }
    .banner { background: #fef3c7; color: #92400e; padding: 6px 10px; border-radius: 6px; font-size: 11px; margin-bottom: 12px; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="no-print" style="background:#0f172a;color:#fff;padding:10px 16px;display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
    <span>ตัวอย่างรายงานผลตรวจ (A4 PDF) — กดปุ่มพิมพ์แล้วเลือก "Save as PDF"</span>
    <button onclick="window.print()" style="background:#0f766e;color:#fff;border:0;padding:8px 16px;border-radius:6px;cursor:pointer;font-family:inherit;font-weight:600;">พิมพ์ / บันทึกเป็น PDF</button>
  </div>

  <div class="header">
    <div>
      <div class="title">รายงานผลการตรวจติดตามอาการขาบวม (3D Leg Volume Report)</div>
      <div style="color:#475569;font-size:12px;">Leg Swelling Monitoring Web Application — SCG × MUICT Research Project</div>
    </div>
    <div style="text-align:right;font-size:11.5px;color:#475569;">
      <div>รหัสผู้ป่วย: <strong>${escapeHtml(patient.id)}</strong></div>
      <div>วันที่ออกรายงาน: ${escapeHtml(generatedAt)}</div>
    </div>
  </div>

  <div class="banner">
    หมายเหตุ: หากเป็นการทดสอบใน Demo Mode ข้อมูลทั้งหมดเป็นข้อมูลสังเคราะห์ (Synthetic Data) ไม่ใช่ข้อมูลผู้ป่วยจริง
  </div>

  <div class="meta-grid">
    <div><strong>ชื่อ-นามสกุล:</strong> ${escapeHtml(patient.name)}</div>
    <div><strong>เพศ / วันเกิด:</strong> ${patient.gender === 'male' ? 'ชาย' : 'หญิง'} / ${escapeHtml(patient.dob)}</div>
    <div><strong>อาการสำคัญ:</strong> ${escapeHtml(patient.symptom)}</div>
    <div><strong>แพทย์ผู้รับผิดชอบ:</strong> ${escapeHtml(doctor.name)}</div>
    <div style="grid-column: 1 / -1;"><strong>ประวัติการแพทย์พื้นฐาน:</strong> ${escapeHtml(patient.medicalHistory || '-')}</div>
  </div>

  ${snapshotBlock}
  ${buildTrendSvg(sorted)}

  <div style="font-size:13px;font-weight:600;margin-top:12px;">ตารางสรุปผลการตรวจวัด (${sorted.length} ครั้ง)</div>
  <table>
    <thead>
      <tr>
        <th style="width:52px;text-align:center;">ครั้งที่</th>
        <th style="width:92px;">วันที่ตรวจ</th>
        <th>อาการโดยสังเขป</th>
        <th style="width:120px;">เส้นรอบวง</th>
        <th style="width:155px;">ปริมาตรขา</th>
        <th>บันทึก/คำวินิจฉัยแพทย์</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml || '<tr><td colspan="6" style="text-align:center;">ไม่มีรายการตรวจที่เลือก</td></tr>'}
    </tbody>
  </table>

  <div class="footer">
    <div>ลงชื่อแพทย์ผู้ตรวจ: ____________________________ (${escapeHtml(doctor.name)})</div>
    <div>Generated by Leg Swelling Monitor v1.0</div>
  </div>
</body>
</html>`

  const win = window.open('', '_blank', 'width=900,height=1020')
  if (!win) {
    // Fallback if popup blocked: download standalone printable HTML file
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `leg-report-${patient.id}.html`
    a.click()
    URL.revokeObjectURL(url)
    return
  }
  win.document.open()
  win.document.write(html)
  win.document.close()
}
