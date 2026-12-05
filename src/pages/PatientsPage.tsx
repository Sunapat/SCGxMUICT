import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDownRight, ArrowUpRight, FolderOpen, PlusCircle, Search } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { listPatientExams, listPatients } from '../services/api'
import type { ExamRecord, Patient } from '../types'

interface PatientRow extends Patient {
  exams: ExamRecord[]
}

function getLatestDelta(exams: ExamRecord[]): { latestVol: number | null; deltaPct: number | null } {
  const sorted = [...exams].sort((a, b) => b.visitNumber - a.visitNumber)
  const vols = sorted
    .map((e) => e.left?.volumeCm3 ?? e.right?.volumeCm3 ?? null)
    .filter((v): v is number => v !== null)
  if (vols.length === 0) return { latestVol: null, deltaPct: null }
  if (vols.length === 1) return { latestVol: vols[0], deltaPct: null }
  const pct = ((vols[0] - vols[1]) / vols[1]) * 100
  return { latestVol: vols[0], deltaPct: +pct.toFixed(1) }
}

export default function PatientsPage() {
  const { user } = useAuth()
  const [query, setQuery] = useState('')
  const [rows, setRows] = useState<PatientRow[] | null>(null)

  useEffect(() => {
    if (!user) return
    let active = true
    void (async () => {
      const patients = await listPatients(user, query)
      const enriched = await Promise.all(
        patients.map(async (p) => ({
          ...p,
          exams: await listPatientExams(p.id),
        })),
      )
      if (active) setRows(enriched)
    })()
    return () => {
      active = false
    }
  }, [user, query])

  if (!user) return null

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1>{user.role === 'admin' ? 'รายชื่อผู้ป่วยทั้งหมด' : 'ผู้ป่วยในความรับผิดชอบ'}</h1>
          <p className="muted-sm">
            คลิกดูประวัติการตรวจเพื่อติดตามแนวโน้มปริมาตรขา หรือเริ่มสแกนวัดปริมาตร 3 มิติครั้งใหม่
          </p>
        </div>
        {user.role === 'admin' && (
          <Link to="/admin" className="btn btn-primary">
            <PlusCircle size={16} />
            <span>ลงทะเบียนผู้ป่วยใหม่</span>
          </Link>
        )}
      </div>

      <section className="card">
        <div className="search-box">
          <Search size={16} />
          <input
            placeholder="ค้นหาด้วย รหัสผู้ป่วย / ชื่อ / อาการ / แพทย์เจ้าของไข้…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        {rows === null ? (
          <div className="empty-box">กำลังโหลดรายชื่อผู้ป่วย…</div>
        ) : rows.length === 0 ? (
          <div className="empty-box">ไม่พบผู้ป่วยที่ตรงกับคำค้นหา</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>รหัส</th>
                  <th>ชื่อผู้ป่วย</th>
                  <th>อาการสำคัญ</th>
                  <th>จำนวนครั้งที่ตรวจ</th>
                  <th>ปริมาตรล่าสุด / แนวโน้ม</th>
                  {user.role === 'admin' && <th>แพทย์ผู้รับผิดชอบ</th>}
                  <th className="text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => {
                  const { latestVol, deltaPct } = getLatestDelta(p.exams)
                  return (
                    <tr key={p.id}>
                      <td>
                        <code className="code-pill">{p.id}</code>
                      </td>
                      <td>
                        <strong>{p.name}</strong>
                        <div className="muted-xs">ลงทะเบียน {p.registeredAt}</div>
                      </td>
                      <td>{p.symptom}</td>
                      <td>{p.exams.length} ครั้ง</td>
                      <td>
                        {latestVol !== null ? (
                          <div className="row-center">
                            <strong>{latestVol.toFixed(0)} cm³</strong>
                            {deltaPct !== null && (
                              <span
                                className={`delta-pill ${deltaPct <= 0 ? 'delta-good' : 'delta-bad'}`}
                                title="เทียบกับการตรวจครั้งก่อนหน้า"
                              >
                                {deltaPct <= 0 ? <ArrowDownRight size={13} /> : <ArrowUpRight size={13} />}
                                {deltaPct > 0 ? `+${deltaPct}%` : `${deltaPct}%`}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="muted-xs">ยังไม่เคยตรวจ</span>
                        )}
                      </td>
                      {user.role === 'admin' && <td>{p.doctor ?? 'ยังไม่ระบุ'}</td>}
                      <td className="text-right">
                        <div className="row-end">
                          <Link to={`/patients/${p.id}`} className="btn btn-ghost btn-sm">
                            <FolderOpen size={14} />
                            <span>ประวัติ/ข้อมูล</span>
                          </Link>
                          <Link to={`/patients/${p.id}/exam`} className="btn btn-primary btn-sm">
                            <PlusCircle size={14} />
                            <span>ตรวจขา 3D</span>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
