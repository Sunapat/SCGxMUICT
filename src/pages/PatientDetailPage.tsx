import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Box, FileText, PlusCircle, Trash2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { deleteExamRecord, getPatientById, listPatientExams } from '../services/api'
import type { ExamRecord, Patient } from '../types'
import TrendChart from '../components/TrendChart'
import { openClinicalPdfReport } from '../utils/pdfReport'

export default function PatientDetailPage() {
  const { patientId } = useParams<{ patientId: string }>()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [patient, setPatient] = useState<Patient | null>(null)
  const [exams, setExams] = useState<ExamRecord[]>([])
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(true)

  const reload = async () => {
    if (!user || !patientId) return
    try {
      const p = await getPatientById(user, patientId)
      if (!p) {
        setErr('ไม่พบข้อมูลผู้ป่วยรายนี้')
      } else {
        setPatient(p)
        setExams(await listPatientExams(p.id))
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'ไม่สามารถโหลดข้อมูลได้')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void reload()
  }, [user, patientId])

  const handleDeleteExam = async (examId: string, visitNumber: number) => {
    if (!user) return
    if (!window.confirm(`ยืนยันลบประวัติการตรวจครั้งที่ ${visitNumber}?`)) return
    await deleteExamRecord(user, examId)
    await reload()
  }

  if (loading) return <div className="empty-box">กำลังโหลดข้อมูลผู้ป่วย…</div>
  if (err || !patient || !user) {
    return (
      <div className="card">
        <div className="alert alert-err">{err || 'ไม่พบข้อมูล'}</div>
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/patients')}>
          กลับหน้ารายชื่อผู้ป่วย
        </button>
      </div>
    )
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <Link to="/patients" className="back-link">
            <ArrowLeft size={15} /> กลับหน้ารายชื่อผู้ป่วย
          </Link>
          <h1>
            {patient.name} <code className="code-pill">{patient.id}</code>
          </h1>
          <p className="muted-sm">{patient.symptom}</p>
        </div>
        <div className="row-wrap">
          <button
            type="button"
            className="btn btn-outline"
            disabled={exams.length === 0}
            onClick={() => openClinicalPdfReport({ patient, exams, doctor: user })}
          >
            <FileText size={16} />
            <span>ส่งออกรายงาน PDF</span>
          </button>
          <Link to={`/patients/${patient.id}/exam`} className="btn btn-primary">
            <PlusCircle size={16} />
            <span>เพิ่มการตรวจขาใหม่</span>
          </Link>
        </div>
      </div>

      <section className="card">
        <h3>ข้อมูลทั่วไปและประวัติการแพทย์</h3>
        <div className="info-grid">
          <div>
            <span className="muted-xs">เพศ / วันเกิด</span>
            <div>
              {patient.gender === 'male' ? 'ชาย' : 'หญิง'} • {patient.dob}
            </div>
          </div>
          <div>
            <span className="muted-xs">เบอร์โทรศัพท์</span>
            <div>{patient.phone}</div>
          </div>
          <div>
            <span className="muted-xs">แพทย์ผู้รับผิดชอบ</span>
            <div>{patient.doctor ?? 'ยังไม่ระบุ'}</div>
          </div>
          <div>
            <span className="muted-xs">วันที่ลงทะเบียน</span>
            <div>{patient.registeredAt}</div>
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <span className="muted-xs">ประวัติการแพทย์</span>
            <div>{patient.medicalHistory || '-'}</div>
          </div>
        </div>
      </section>

      <section className="card">
        <TrendChart exams={exams} />
      </section>

      <section className="card">
        <div className="row-between">
          <h3>ประวัติการตรวจวัดปริมาตรขา ({exams.length} ครั้ง)</h3>
          <span className="muted-xs">คลิก "ดูโมเดล 3D" เพื่อตรวจสอบโมเดลและเส้นรอบวง</span>
        </div>

        {exams.length === 0 ? (
          <div className="empty-box">ยังไม่มีประวัติการตรวจ กด "เพิ่มการตรวจขาใหม่" เพื่อเริ่มสแกน</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ครั้งที่</th>
                  <th>วันที่ตรวจ</th>
                  <th>ข้างที่ตรวจ</th>
                  <th>อาการ / บันทึกแพทย์</th>
                  <th>เส้นรอบวง</th>
                  <th>ปริมาตรขา</th>
                  <th className="text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {exams.map((ex) => (
                  <tr key={ex.id}>
                    <td>
                      <strong>#{ex.visitNumber}</strong>
                    </td>
                    <td>{ex.date}</td>
                    <td>
                      <span className="tag">
                        {ex.side === 'both' ? 'สองข้าง' : ex.side === 'left' ? 'ซ้าย' : 'ขวา'}
                      </span>
                    </td>
                    <td>
                      <div>{ex.symptomSummary || '-'}</div>
                      {ex.notes && <div className="muted-xs">{ex.notes}</div>}
                    </td>
                    <td>
                      {ex.left?.circumferenceCm && <div>ซ้าย: {ex.left.circumferenceCm} cm</div>}
                      {ex.right?.circumferenceCm && <div>ขวา: {ex.right.circumferenceCm} cm</div>}
                    </td>
                    <td>
                      {ex.left?.volumeCm3 && (
                        <div>
                          ซ้าย: <strong>{ex.left.volumeCm3.toFixed(1)} cm³</strong>
                        </div>
                      )}
                      {ex.right?.volumeCm3 && (
                        <div>
                          ขวา: <strong>{ex.right.volumeCm3.toFixed(1)} cm³</strong>
                        </div>
                      )}
                    </td>
                    <td className="text-right">
                      <div className="row-end">
                        <Link to={`/patients/${patient.id}/exams/${ex.id}`} className="btn btn-primary btn-sm">
                          <Box size={14} />
                          <span>ดูโมเดล 3D</span>
                        </Link>
                        <button
                          type="button"
                          className="btn btn-danger-ghost btn-sm"
                          onClick={() => void handleDeleteExam(ex.id, ex.visitNumber)}
                          title="ลบผลตรวจนี้"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
