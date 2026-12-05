import { useEffect, useState } from 'react'
import { FileText } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { listPatientExams, listPatients } from '../services/api'
import type { ExamRecord, Patient } from '../types'
import { openClinicalPdfReport } from '../utils/pdfReport'

export default function ReportsPage() {
  const { user } = useAuth()
  const [patients, setPatients] = useState<Patient[]>([])
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null)
  const [exams, setExams] = useState<ExamRecord[]>([])
  const [selectedExamIds, setSelectedExamIds] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (!user) return
    void listPatients(user).then((list) => {
      setPatients(list)
      if (list.length > 0) setSelectedPatient(list[0])
    })
  }, [user])

  useEffect(() => {
    if (!selectedPatient) {
      setExams([])
      setSelectedExamIds(new Set())
      return
    }
    void listPatientExams(selectedPatient.id).then((list) => {
      setExams(list)
      setSelectedExamIds(new Set(list.map((e) => e.id)))
    })
  }, [selectedPatient])

  const toggleExam = (id: string) => {
    setSelectedExamIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleGenerate = () => {
    if (!user || !selectedPatient) return
    const chosen = exams.filter((e) => selectedExamIds.has(e.id))
    openClinicalPdfReport({
      patient: selectedPatient,
      exams: chosen,
      doctor: user,
      snapshotDataUrl: chosen[0]?.left?.snapshotDataUrl ?? chosen[0]?.right?.snapshotDataUrl,
    })
  }

  if (!user) return null

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1>สร้างรายงานผลการตรวจ (Clinical PDF Report)</h1>
          <p className="muted-sm">เลือกผู้ป่วยและรายการตรวจย้อนหลังที่ต้องการรวมในรายงาน A4 สำหรับส่งมอบให้ผู้ป่วย</p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!selectedPatient || selectedExamIds.size === 0}
          onClick={handleGenerate}
        >
          <FileText size={16} />
          <span>สร้างรายงาน PDF ({selectedExamIds.size} รายการ)</span>
        </button>
      </div>

      <div className="report-grid">
        <section className="card">
          <h3>1. เลือกผู้ป่วย</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>รหัส</th>
                  <th>ชื่อผู้ป่วย</th>
                  <th>เลือก</th>
                </tr>
              </thead>
              <tbody>
                {patients.map((p) => (
                  <tr
                    key={p.id}
                    className={selectedPatient?.id === p.id ? 'row-selected' : ''}
                    onClick={() => setSelectedPatient(p)}
                    style={{ cursor: 'pointer' }}
                  >
                    <td>
                      <code className="code-pill">{p.id}</code>
                    </td>
                    <td>{p.name}</td>
                    <td>
                      <input
                        type="radio"
                        checked={selectedPatient?.id === p.id}
                        onChange={() => setSelectedPatient(p)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <h3>2. เลือกผลตรวจที่ต้องการสร้างรายงาน</h3>
          {exams.length === 0 ? (
            <div className="empty-box">ผู้ป่วยรายนี้ยังไม่มีประวัติการตรวจ</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>เลือก</th>
                    <th>ครั้งที่</th>
                    <th>วันที่ตรวจ</th>
                    <th>อาการ</th>
                    <th>เส้นรอบวง</th>
                    <th>ปริมาตร</th>
                  </tr>
                </thead>
                <tbody>
                  {exams.map((ex) => (
                    <tr key={ex.id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selectedExamIds.has(ex.id)}
                          onChange={() => toggleExam(ex.id)}
                        />
                      </td>
                      <td>#{ex.visitNumber}</td>
                      <td>{ex.date}</td>
                      <td>{ex.symptomSummary}</td>
                      <td>
                        {[
                          ex.left?.circumferenceCm ? `ซ้าย ${ex.left.circumferenceCm} cm` : null,
                          ex.right?.circumferenceCm ? `ขวา ${ex.right.circumferenceCm} cm` : null,
                        ]
                          .filter(Boolean)
                          .join(' / ')}
                      </td>
                      <td>
                        {[
                          ex.left?.volumeCm3 ? `ซ้าย ${ex.left.volumeCm3.toFixed(0)} cm³` : null,
                          ex.right?.volumeCm3 ? `ขวา ${ex.right.volumeCm3.toFixed(0)} cm³` : null,
                        ]
                          .filter(Boolean)
                          .join(' / ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
