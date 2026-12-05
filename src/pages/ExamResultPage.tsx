import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, FileText, Upload } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { getExamById, getPatientById } from '../services/api'
import { buildSampleLegReconstruction, loadMeshFile } from '../lib/meshLoader'
import type { ExamRecord, Patient, Reconstruction, SingleSide } from '../types'
import Viewer3D, { type Viewer3DHandle } from '../components/Viewer3D'
import { openClinicalPdfReport } from '../utils/pdfReport'

export default function ExamResultPage() {
  const { patientId, examId } = useParams<{ patientId: string; examId: string }>()
  const { user } = useAuth()
  const viewerRef = useRef<Viewer3DHandle>(null)

  const [patient, setPatient] = useState<Patient | null>(null)
  const [exam, setExam] = useState<ExamRecord | null>(null)
  const [selectedSide, setSelectedSide] = useState<SingleSide>('left')
  const [customMesh, setCustomMesh] = useState<Reconstruction | null>(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    if (!user || !patientId || !examId) return
    void Promise.all([getPatientById(user, patientId), getExamById(examId)]).then(([p, ex]) => {
      setPatient(p)
      setExam(ex)
      if (ex) {
        setSelectedSide(ex.left ? 'left' : 'right')
      }
    })
  }, [user, patientId, examId])

  const sideData = exam ? (selectedSide === 'left' ? exam.left : exam.right) : undefined

  const reconstruction = useMemo<Reconstruction | null>(() => {
    if (customMesh) return customMesh
    if (!sideData) return null
    return buildSampleLegReconstruction({
      swellingFactor: sideData.demoSwellingFactor ?? 1.08,
      side: selectedSide,
      planes: sideData.planes,
      confirmedCut: sideData.confirmedCut,
      name: sideData.meshName,
    })
  }, [customMesh, sideData, selectedSide])

  const handleLoadMesh = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    try {
      setCustomMesh(await loadMeshFile(f, { side: selectedSide, confirmedCut: true }))
      setErr('')
    } catch (x) {
      setErr(x instanceof Error ? x.message : 'ไม่สามารถโหลดไฟล์ได้')
    }
  }

  if (!patient || !exam || !user) {
    return <div className="empty-box">กำลังโหลดผลแบบจำลอง 3 มิติ…</div>
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <Link to={`/patients/${patient.id}`} className="back-link">
            <ArrowLeft size={15} /> กลับหน้าประวัติผู้ป่วย
          </Link>
          <h1>
            ผลตรวจครั้งที่ {exam.visitNumber} — {patient.name}
          </h1>
          <p className="muted-sm">
            วันที่ตรวจ: {exam.date} • อาการ: {exam.symptomSummary}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() =>
            openClinicalPdfReport({
              patient,
              exams: [exam],
              doctor: user,
              snapshotDataUrl: viewerRef.current?.captureSnapshot() ?? sideData?.snapshotDataUrl,
            })
          }
        >
          <FileText size={16} />
          <span>ส่งออกรายงาน PDF (พร้อมภาพ 3D)</span>
        </button>
      </div>

      {exam.left && exam.right && (
        <div className="side-tabs">
          <button
            type="button"
            className={`side-tab ${selectedSide === 'left' ? 'active' : ''}`}
            onClick={() => {
              setSelectedSide('left')
              setCustomMesh(null)
            }}
          >
            ขาซ้าย ({exam.left.volumeCm3?.toFixed(1)} cm³)
          </button>
          <button
            type="button"
            className={`side-tab ${selectedSide === 'right' ? 'active' : ''}`}
            onClick={() => {
              setSelectedSide('right')
              setCustomMesh(null)
            }}
          >
            ขาขวา ({exam.right.volumeCm3?.toFixed(1)} cm³)
          </button>
        </div>
      )}

      {reconstruction && sideData && (
        <section className="card">
          <div className="result-layout">
            <div className="result-viewer-col">
              <Viewer3D
                ref={viewerRef}
                geometry={reconstruction.geometry}
                asPoints={reconstruction.asPoints}
                planes={reconstruction.planes}
                linearScaleCmPerUnit={reconstruction.linearScaleCmPerUnit}
              />
            </div>

            <div className="result-info-col">
              <div className="metric-card">
                <span className="muted-xs">ปริมาตรขาที่บันทึกไว้</span>
                <div className="metric-big">
                  {(customMesh?.volume ?? sideData.volumeCm3)?.toFixed(1) ?? '—'} cm³
                </div>
                {(customMesh?.volume ?? sideData.volumeCm3) && (
                  <div className="muted-xs">
                    ({(((customMesh?.volume ?? sideData.volumeCm3) ?? 0) / 1000).toFixed(3)} ลิตร)
                  </div>
                )}
              </div>

              <div className="metric-card">
                <span className="muted-xs">เส้นรอบวงขา</span>
                <div className="metric-big">
                  {(customMesh?.circ ?? sideData.circumferenceCm)?.toFixed(1) ?? '—'} cm
                </div>
              </div>

              <div className="metric-card">
                <span className="muted-xs">บันทึกการวินิจฉัยแพทย์</span>
                <p style={{ margin: '6px 0 0' }}>{exam.notes || 'ไม่มีบันทึกเพิ่มเติม'}</p>
              </div>

              <div className="metric-card">
                <span className="muted-xs">รายละเอียดเทคนิค</span>
                <div className="muted-xs" style={{ marginTop: 6 }}>
                  ไฟล์: {reconstruction.name}
                  <br />
                  Method: {sideData.method}
                  <br />
                  จำนวนระนาบตัด: {sideData.planes.length} ระนาบ
                </div>
              </div>

              {err && <div className="alert alert-err">{err}</div>}

              <label className="btn btn-outline btn-full file-btn">
                <Upload size={15} />
                <span>เปิดไฟล์ .ply / .stl อื่นมาเปรียบเทียบ</span>
                <input type="file" accept=".ply,.stl" hidden onChange={(e) => void handleLoadMesh(e)} />
              </label>

              <Link to={`/patients/${patient.id}/exam`} className="btn btn-ghost btn-full">
                สร้างผลตรวจใหม่สำหรับผู้ป่วยรายนี้
              </Link>
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
