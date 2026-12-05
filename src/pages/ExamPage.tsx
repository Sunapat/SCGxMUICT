import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  Save,
  Sparkles,
  Upload,
  X,
  XCircle,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { getPatientById, saveExamRecord } from '../services/api'
import {
  computeEnabled,
  defaultComputeClient,
  MAX_PHOTOS,
  MIN_PHOTOS,
  simulateCalibrationPass,
  simulateFramingPass,
  simulateRecutPass,
} from '../services/computeClient'
import { loadMeshFile } from '../lib/meshLoader'
import type {
  CuttingPlane,
  FramingReport,
  Patient,
  PipelinePhase,
  Reconstruction,
  Side,
  SideMeasurement,
  SingleSide,
  SliceMetrics,
} from '../types'
import Viewer3D, { type Viewer3DHandle } from '../components/Viewer3D'
import CuttingPlaneControls from '../components/CuttingPlaneControls'
import FramingReviewPanel from '../components/FramingReviewPanel'
import { openClinicalPdfReport } from '../utils/pdfReport'

interface SideRunState {
  phase: PipelinePhase
  statusText: string
  jobId: string | null
  framing: FramingReport | null
  uncut: Reconstruction | null
  finalResult: Reconstruction | null
  planes: CuttingPlane[]
  slices: SliceMetrics[]
  snapshotDataUrl: string | null
  error: string
}

const emptySideState = (): SideRunState => ({
  phase: 'idle',
  statusText: '',
  jobId: null,
  framing: null,
  uncut: null,
  finalResult: null,
  planes: [],
  slices: [],
  snapshotDataUrl: null,
  error: '',
})

export default function ExamPage() {
  const { patientId } = useParams<{ patientId: string }>()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [patient, setPatient] = useState<Patient | null>(null)
  const [sideMode, setSideMode] = useState<Side>('left')
  const [activeSide, setActiveSide] = useState<SingleSide>('left')

  // Per-leg photo lists (properly separated when sideMode === 'both')
  const [leftFiles, setLeftFiles] = useState<File[]>([])
  const [rightFiles, setRightFiles] = useState<File[]>([])
  const [extraFiles, setExtraFiles] = useState<File[]>([])
  const [symptomSummary, setSymptomSummary] = useState('')
  const [notes, setNotes] = useState('')

  const [runs, setRuns] = useState<Record<SingleSide, SideRunState>>({
    left: emptySideState(),
    right: emptySideState(),
  })

  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  const abortRef = useRef<AbortController | null>(null)
  const viewerRef = useRef<Viewer3DHandle>(null)

  useEffect(() => {
    if (!user || !patientId) return
    void getPatientById(user, patientId).then((p) => {
      if (p) {
        setPatient(p)
        setSymptomSummary(p.symptom)
      }
    })
  }, [user, patientId])

  // Abort any in-flight compute polling when navigating away
  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  // Keep activeSide synchronized with sideMode
  useEffect(() => {
    if (sideMode === 'left') setActiveSide('left')
    else if (sideMode === 'right') setActiveSide('right')
  }, [sideMode])

  const leftThumbs = useMemo(() => leftFiles.map((f) => URL.createObjectURL(f)), [leftFiles])
  const rightThumbs = useMemo(() => rightFiles.map((f) => URL.createObjectURL(f)), [rightFiles])
  useEffect(() => () => leftThumbs.forEach((u) => URL.revokeObjectURL(u)), [leftThumbs])
  useEffect(() => () => rightThumbs.forEach((u) => URL.revokeObjectURL(u)), [rightThumbs])

  const updateRun = useCallback((target: SingleSide, patch: Partial<SideRunState>) => {
    setRuns((prev) => ({ ...prev, [target]: { ...prev[target], ...patch } }))
  }, [])

  const currentRun = runs[activeSide]
  const currentFiles = activeSide === 'left' ? leftFiles : rightFiles
  const setCurrentFiles = activeSide === 'left' ? setLeftFiles : setRightFiles

  const handleStartPass1 = async (target: SingleSide, useDemo: boolean) => {
    const files = target === 'left' ? leftFiles : rightFiles
    if (!useDemo && (files.length < MIN_PHOTOS || files.length > MAX_PHOTOS)) {
      updateRun(target, {
        error: `กรุณาอัปโหลดรูปถ่ายขา${target === 'left' ? 'ซ้าย' : 'ขวา'}ระหว่าง ${MIN_PHOTOS}–${MAX_PHOTOS} รูป (ตอนนี้เลือก ${files.length} รูป)`,
      })
      return
    }

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    updateRun(target, {
      phase: 'uploading',
      statusText: 'กำลังอัปโหลดภาพถ่ายเข้าสู่ Stage 0 (Framing Gate)…',
      error: '',
      framing: null,
      uncut: null,
      finalResult: null,
    })

    try {
      const res =
        computeEnabled && !useDemo
          ? await defaultComputeClient.submitForFraming(files, {
              signal: controller.signal,
              onProgress: (_s, msg) => updateRun(target, { phase: 'prep', statusText: msg }),
            })
          : await simulateFramingPass(files.length || 8, controller.signal, (_s, msg) =>
              updateRun(target, { phase: 'prep', statusText: msg }),
            )

      updateRun(target, {
        phase: 'awaiting-framing',
        jobId: res.jobId,
        framing: res.status.framing,
        statusText: 'Stage 0 ตรวจสอบเสร็จสิ้น — กรุณาตรวจสอบผลก่อนสร้างโมเดล 3 มิติ',
      })
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        updateRun(target, { phase: 'idle', statusText: 'ยกเลิกการประมวลผลแล้ว' })
        return
      }
      updateRun(target, {
        phase: 'error',
        error: e instanceof Error ? e.message : 'เกิดข้อผิดพลาดในขั้นตอน Stage 0',
      })
    }
  }

  const handleRunCalibration = async (target: SingleSide, strict: boolean) => {
    const run = runs[target]
    if (!run.jobId) return

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    updateRun(target, {
      phase: 'calibrating',
      statusText: 'กำลังรัน Stages 1–6 (--no-cut) เพื่อสร้างโมเดล 3 มิติและหาสเกล ArUco…',
      error: '',
    })

    try {
      const isLiveJob = computeEnabled && !run.jobId.startsWith('demo_')
      const swelling = target === 'left' ? 1.14 : 1.02

      const uncut = isLiveJob
        ? await defaultComputeClient.runCalibration(run.jobId, strict, target, {
            signal: controller.signal,
            onProgress: (_s, msg) => updateRun(target, { statusText: msg }),
          })
        : await simulateCalibrationPass(run.jobId, target, swelling, controller.signal, (_s, msg) =>
            updateRun(target, { statusText: msg }),
          )

      updateRun(target, {
        phase: 'awaiting-cut',
        uncut,
        planes: uncut.planes,
        statusText: 'สร้างโมเดล Uncut สำเร็จ — กรุณาตรวจสอบ/ปรับระนาบตัดแล้วยืนยัน (/recut)',
      })
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        updateRun(target, { phase: 'awaiting-framing', statusText: 'ยกเลิกการสร้างโมเดล' })
        return
      }
      updateRun(target, {
        phase: 'error',
        error: e instanceof Error ? e.message : 'เกิดข้อผิดพลาดระหว่าง Calibration Stages 1–6',
      })
    }
  }

  const handleConfirmRecut = async (target: SingleSide) => {
    const run = runs[target]
    if (!run.uncut) return

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    const snap = viewerRef.current?.captureSnapshot() ?? null

    updateRun(target, {
      phase: 'recutting',
      statusText: 'กำลังรัน Stages 5–6 (/recut) เพื่อตัดโมเดลและคำนวณปริมาตรจริง…',
      error: '',
      snapshotDataUrl: snap,
    })

    try {
      const isLiveJob = computeEnabled && run.jobId && !run.jobId.startsWith('demo_')
      const finalResult = isLiveJob
        ? await defaultComputeClient.confirmRecut(run.jobId!, run.planes, target, {
            signal: controller.signal,
            onProgress: (_s, msg) => updateRun(target, { statusText: msg }),
          })
        : await simulateRecutPass(run.uncut, run.planes, controller.signal, (_s, msg) =>
            updateRun(target, { statusText: msg }),
          )

      updateRun(target, {
        phase: 'done',
        finalResult,
        statusText: 'คำนวณปริมาตรหลังยืนยันระนาบตัดเสร็จสมบูรณ์',
      })
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        updateRun(target, { phase: 'awaiting-cut', statusText: 'ยกเลิกการ Recut' })
        return
      }
      updateRun(target, {
        phase: 'awaiting-cut',
        error: e instanceof Error ? e.message : 'การคำนวณ /recut ล้มเหลว',
      })
    }
  }

  const handleLoadLocalMesh = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const loaded = await loadMeshFile(file, { side: activeSide, confirmedCut: false })
      updateRun(activeSide, {
        phase: 'awaiting-cut',
        jobId: 'demo_local_mesh',
        uncut: loaded,
        finalResult: null,
        planes: loaded.planes,
        error: '',
        statusText: `โหลดไฟล์ ${file.name} ผ่าน Web Worker เรียบร้อย`,
      })
    } catch (err) {
      updateRun(activeSide, {
        error: err instanceof Error ? err.message : 'ไม่สามารถโหลดไฟล์โมเดลได้',
      })
    }
  }

  const activeReconstruction = currentRun.finalResult ?? currentRun.uncut

  const requiredSides: SingleSide[] = sideMode === 'both' ? ['left', 'right'] : [sideMode]
  const canSave = requiredSides.every((s) => runs[s].finalResult !== null)

  const handleSaveExam = async () => {
    if (!user || !patient || !canSave) return
    setSaving(true)
    setSaveError('')
    try {
      const snapNow = viewerRef.current?.captureSnapshot() ?? null

      const buildSideMeasurement = (s: SingleSide): SideMeasurement | undefined => {
        if (!requiredSides.includes(s)) return undefined
        const r = runs[s]
        const fin = r.finalResult!
        return {
          side: s,
          jobId: fin.jobId ?? r.jobId,
          volumeCm3: fin.volume,
          circumferenceCm: fin.circ,
          linearScaleCmPerUnit: fin.linearScaleCmPerUnit,
          planes: r.planes,
          meshName: fin.name,
          method: fin.method,
          confirmedCut: fin.confirmedCut,
          snapshotDataUrl: (s === activeSide ? snapNow : null) ?? r.snapshotDataUrl ?? undefined,
          demoSwellingFactor: s === 'left' ? 1.14 : 1.02,
        }
      }

      const created = await saveExamRecord(user, {
        patientId: patient.id,
        side: sideMode,
        symptomSummary: symptomSummary.trim() || patient.symptom,
        notes: notes.trim(),
        left: buildSideMeasurement('left'),
        right: buildSideMeasurement('right'),
        extraPhotoCount: extraFiles.length,
      })

      navigate(`/patients/${patient.id}/exams/${created.id}`)
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'บันทึกผลตรวจไม่สำเร็จ')
      setSaving(false)
    }
  }

  if (!patient || !user) return <div className="empty-box">กำลังเตรียมหน้าตรวจขา…</div>

  const stepIndex = (phase: PipelinePhase): number => {
    if (phase === 'idle' || phase === 'uploading' || phase === 'prep') return 0
    if (phase === 'awaiting-framing') return 1
    if (phase === 'calibrating') return 2
    if (phase === 'awaiting-cut') return 3
    if (phase === 'recutting') return 4
    if (phase === 'done') return 5
    return 0
  }

  const currentStep = stepIndex(currentRun.phase)

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <Link to={`/patients/${patient.id}`} className="back-link">
            <ArrowLeft size={15} /> กลับหน้าประวัติผู้ป่วย
          </Link>
          <h1>
            ตรวจวัดปริมาตรขา 3 มิติ: {patient.name} <code className="code-pill">{patient.id}</code>
          </h1>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!canSave || saving}
          onClick={() => void handleSaveExam()}
        >
          <Save size={16} />
          <span>{saving ? 'กำลังบันทึก…' : 'บันทึกผลการตรวจลงประวัติ'}</span>
        </button>
      </div>

      {/* Step 1: Exam Setup & Side Selector */}
      <section className="card">
        <div className="form-grid-2">
          <label className="field">
            <span>ข้างที่ต้องการตรวจ</span>
            <select
              value={sideMode}
              onChange={(e) => setSideMode(e.target.value as Side)}
            >
              <option value="left">ขาซ้ายข้างเดียว</option>
              <option value="right">ขาขวาข้างเดียว</option>
              <option value="both">ทั้งสองข้าง (แยกรูปซ้าย-ขวา)</option>
            </select>
          </label>

          <label className="field">
            <span>อาการโดยสังเขปในการตรวจครั้งนี้</span>
            <input
              value={symptomSummary}
              onChange={(e) => setSymptomSummary(e.target.value)}
              placeholder="เช่น ขาซ้ายบวมตึงน้อยลง"
            />
          </label>
        </div>

        <label className="field">
          <span>บันทึกการวินิจฉัย / ข้อมูลเพิ่มเติม (จะถูกบันทึกจริงพร้อมผลตรวจ)</span>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="ระบุระดับการกดบุ๋ม, ค่าเลือด, ยาที่ปรับ หรือคำแนะนำผู้ป่วย…"
          />
        </label>

        <label className="field">
          <span>รูปถ่ายอาการเพิ่มเติม (ไม่บังคับ — สำหรับประกอบการติดตามอาการ)</span>
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => setExtraFiles(Array.from(e.target.files ?? []))}
          />
          {extraFiles.length > 0 && <span className="muted-xs">แนบรูปเพิ่มเติมแล้ว {extraFiles.length} รูป</span>}
        </label>
      </section>

      {/* Dual-leg Tabs when sideMode === 'both' */}
      {sideMode === 'both' && (
        <div className="side-tabs">
          {(['left', 'right'] as SingleSide[]).map((s) => (
            <button
              key={s}
              type="button"
              className={`side-tab ${activeSide === s ? 'active' : ''}`}
              onClick={() => setActiveSide(s)}
            >
              <span>{s === 'left' ? 'ขาซ้าย (Left Leg)' : 'ขาขวา (Right Leg)'}</span>
              <span className={`mini-dot ${runs[s].finalResult ? 'dot-done' : 'dot-pending'}`} />
              <span className="muted-xs">
                {runs[s].finalResult?.volume ? `${runs[s].finalResult.volume} cm³` : 'รอยืนยัน'}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Pipeline Stepper */}
      <div className="stepper">
        {[
          '1. อัปโหลด 6–12 รูป',
          '2. ตรวจเฟรม Stage 0',
          '3. สร้างโมเดล (--no-cut)',
          '4. ปรับระนาบตัด 3D',
          '5. คำนวณจริง (/recut)',
        ].map((label, idx) => (
          <div
            key={label}
            className={`step-chip ${currentStep > idx ? 'done' : currentStep === idx ? 'active' : ''}`}
          >
            {label}
          </div>
        ))}
      </div>

      {/* Upload Section for Active Side */}
      <section className="card">
        <div className="row-between">
          <div>
            <h3>
              อัปโหลดภาพถ่ายขา{activeSide === 'left' ? 'ซ้าย' : 'ขวา'} ({MIN_PHOTOS}–{MAX_PHOTOS} รูป)
            </h3>
            <p className="muted-sm">
              ถ่ายรอบขาให้เห็นลูกบาศก์อ้างอิง ArUco 10 ซม. ครบทุกภาพ (รองรับ JPG, PNG, HEIC ไม่เกิน 25 MB/รูป)
            </p>
          </div>
          <label className="btn btn-ghost btn-sm file-btn">
            <Upload size={14} />
            <span>โหลดไฟล์ .ply / .stl โดยตรง</span>
            <input type="file" accept=".ply,.stl" hidden onChange={(e) => void handleLoadLocalMesh(e)} />
          </label>
        </div>

        <div className="upload-zone">
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => setCurrentFiles(Array.from(e.target.files ?? []))}
          />
          <div className="muted-sm">
            เลือกแล้ว <strong>{currentFiles.length}</strong> รูป (ต้องมี {MIN_PHOTOS}–{MAX_PHOTOS} รูป)
          </div>
        </div>

        {currentFiles.length > 0 && (
          <div className="thumb-grid">
            {(activeSide === 'left' ? leftThumbs : rightThumbs).map((url, idx) => (
              <div key={url} className="thumb-item">
                <img src={url} alt={`Photo ${idx + 1}`} />
                <button
                  type="button"
                  className="thumb-remove"
                  onClick={() => setCurrentFiles((prev) => prev.filter((_, i) => i !== idx))}
                  title="ลบรูปนี้"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        )}

        {currentRun.error && <div className="alert alert-err">{currentRun.error}</div>}
        {currentRun.statusText && !currentRun.error && (
          <div className="alert alert-info row-between">
            <span>{currentRun.statusText}</span>
            {['uploading', 'prep', 'calibrating', 'recutting'].includes(currentRun.phase) && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => abortRef.current?.abort()}
              >
                <XCircle size={14} /> ยกเลิก
              </button>
            )}
          </div>
        )}

        <div className="row-wrap">
          <button
            type="button"
            className="btn btn-primary"
            disabled={['uploading', 'prep', 'calibrating', 'recutting'].includes(currentRun.phase)}
            onClick={() => void handleStartPass1(activeSide, false)}
          >
            <Upload size={16} />
            <span>ส่งภาพตรวจ Stage 0 (Framing Gate)</span>
          </button>

          <button
            type="button"
            className="btn btn-outline"
            disabled={['uploading', 'prep', 'calibrating', 'recutting'].includes(currentRun.phase)}
            onClick={() => void handleStartPass1(activeSide, true)}
          >
            <Sparkles size={16} />
            <span>ทดสอบครบทุกขั้นตอนด้วย Demo 3D (ไม่ต้องอัปโหลดรูป)</span>
          </button>
        </div>
      </section>

      {/* Pass 1 Output: Stage 0 Framing Review */}
      {currentRun.phase === 'awaiting-framing' && currentRun.framing && currentRun.jobId && (
        <FramingReviewPanel
          jobId={currentRun.jobId}
          framing={currentRun.framing}
          busy={false}
          onContinue={(strict) => void handleRunCalibration(activeSide, strict)}
          onRetake={() => updateRun(activeSide, emptySideState())}
        />
      )}

      {/* Pass 2 & Pass 3 Output: Interactive 3D Viewer + Cutting Plane Confirmation */}
      {activeReconstruction && (
        <section className="card">
          <div className="row-between">
            <div>
              <h3>
                แบบจำลองขา 3 มิติ — ขา{activeSide === 'left' ? 'ซ้าย' : 'ขวา'}
              </h3>
              <p className="muted-xs">
                ไฟล์: {activeReconstruction.name} • Scale: {activeReconstruction.linearScaleCmPerUnit.toFixed(4)} cm/unit • Method: {activeReconstruction.method}
              </p>
            </div>
            <span className={`status-badge ${activeReconstruction.confirmedCut ? 'badge-ok' : 'badge-warn'}`}>
              {activeReconstruction.confirmedCut ? 'ยืนยันระนาบตัดแล้ว (Confirmed)' : 'รอยืนยันระนาบตัด (--no-cut)'}
            </span>
          </div>

          <div className="result-layout">
            <div className="result-viewer-col">
              <Viewer3D
                ref={viewerRef}
                geometry={activeReconstruction.geometry}
                asPoints={activeReconstruction.asPoints}
                planes={currentRun.planes}
                linearScaleCmPerUnit={activeReconstruction.linearScaleCmPerUnit}
                onSlicesComputed={(slices) => updateRun(activeSide, { slices })}
              />
            </div>

            <div className="result-info-col">
              <div className="metric-card">
                <span className="muted-xs">ปริมาตรขาที่ยืนยันแล้ว (Confirmed Volume)</span>
                <div className="metric-big">
                  {currentRun.finalResult?.volume !== null && currentRun.finalResult?.volume !== undefined
                    ? `${currentRun.finalResult.volume.toFixed(1)} cm³`
                    : 'รอยืนยันระนาบตัด'}
                </div>
                {currentRun.finalResult?.volume && (
                  <div className="muted-xs">
                    ({(currentRun.finalResult.volume / 1000).toFixed(3)} ลิตร)
                  </div>
                )}
              </div>

              <div className="metric-card">
                <span className="muted-xs">เส้นรอบวงหน้าตัด ณ ระนาบหลัก (Cross-Section)</span>
                <div className="metric-big">
                  {currentRun.slices[currentRun.slices.length - 1]?.circumferenceCm
                    ? `${currentRun.slices[currentRun.slices.length - 1].circumferenceCm} cm`
                    : activeReconstruction.circ
                      ? `${activeReconstruction.circ} cm`
                      : '—'}
                </div>
              </div>

              {currentRun.uncut && (
                <CuttingPlaneControls
                  geometry={currentRun.uncut.geometry}
                  asPoints={currentRun.uncut.asPoints}
                  planes={currentRun.planes}
                  slices={currentRun.slices}
                  linearScaleCmPerUnit={currentRun.uncut.linearScaleCmPerUnit}
                  confirmedCut={Boolean(currentRun.finalResult)}
                  busy={currentRun.phase === 'recutting'}
                  onChangePlanes={(planes) => updateRun(activeSide, { planes })}
                  onConfirmRecut={() => void handleConfirmRecut(activeSide)}
                />
              )}

              {currentRun.finalResult && (
                <div className="alert alert-ok row-center">
                  <CheckCircle2 size={16} />
                  <span>ยืนยันการวัดขา{activeSide === 'left' ? 'ซ้าย' : 'ขวา'}เรียบร้อยแล้ว</span>
                </div>
              )}

              {saveError && <div className="alert alert-err">{saveError}</div>}

              <div className="row-wrap">
                <button
                  type="button"
                  className="btn btn-primary btn-full"
                  disabled={!canSave || saving}
                  onClick={() => void handleSaveExam()}
                >
                  <Save size={16} />
                  <span>
                    {canSave
                      ? 'บันทึกผลการตรวจทั้งหมดลงประวัติผู้ป่วย'
                      : sideMode === 'both'
                        ? 'กรุณายืนยันระนาบตัดให้ครบทั้ง 2 ข้างก่อนบันทึก'
                        : 'กรุณากดยืนยันระนาบตัด (/recut) ก่อนบันทึก'}
                  </span>
                </button>
                {currentRun.finalResult && (
                  <button
                    type="button"
                    className="btn btn-outline btn-full"
                    onClick={() =>
                      openClinicalPdfReport({
                        patient,
                        exams: [
                          {
                            id: 'preview',
                            patientId: patient.id,
                            visitNumber: 0,
                            date: new Date().toISOString().slice(0, 10),
                            side: sideMode,
                            symptomSummary,
                            notes,
                            left:
                              activeSide === 'left'
                                ? {
                                    side: 'left',
                                    jobId: currentRun.jobId,
                                    volumeCm3: currentRun.finalResult!.volume,
                                    circumferenceCm: currentRun.finalResult!.circ,
                                    linearScaleCmPerUnit: currentRun.finalResult!.linearScaleCmPerUnit,
                                    planes: currentRun.planes,
                                    meshName: currentRun.finalResult!.name,
                                    method: currentRun.finalResult!.method,
                                    confirmedCut: true,
                                  }
                                : undefined,
                            right:
                              activeSide === 'right'
                                ? {
                                    side: 'right',
                                    jobId: currentRun.jobId,
                                    volumeCm3: currentRun.finalResult!.volume,
                                    circumferenceCm: currentRun.finalResult!.circ,
                                    linearScaleCmPerUnit: currentRun.finalResult!.linearScaleCmPerUnit,
                                    planes: currentRun.planes,
                                    meshName: currentRun.finalResult!.name,
                                    method: currentRun.finalResult!.method,
                                    confirmedCut: true,
                                  }
                                : undefined,
                            extraPhotoCount: extraFiles.length,
                            createdBy: user.username,
                          },
                        ],
                        doctor: user,
                        snapshotDataUrl: viewerRef.current?.captureSnapshot(),
                      })
                    }
                  >
                    <FileText size={16} />
                    <span>ดูตัวอย่างรายงาน PDF พร้อมภาพ 3D</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
