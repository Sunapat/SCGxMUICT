/**
 * API Adapter Layer
 * - Default mode: LocalStorage-backed synthetic clinical database for instant Demo / Vercel preview.
 * - Real backend mode: Set `VITE_API_URL` to switch to REST calls against teammates' backend.
 *
 * SECURITY NOTE: Role-based filtering inside MockLocalStorageAdapter exists purely for UI demo.
 * Production deployments MUST enforce JWT verification and RBAC/IDOR checks server-side.
 */
import type { AuditLog, ExamRecord, Patient, Role, User } from '../types'

interface StoredAccount extends User {
  password: string
}

interface DemoDatabase {
  users: StoredAccount[]
  patients: Patient[]
  exams: ExamRecord[]
  auditLogs: AuditLog[]
}

const STORAGE_KEY = 'leg_swelling_monitor_demo_db_v1'
export const API_URL: string = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')

const SEED_DB: DemoDatabase = {
  users: [
    {
      id: 'U001',
      username: 'doctor1',
      email: 'somchai.md@hospital.demo',
      password: 'demo1234',
      role: 'doctor',
      name: 'นพ. สมยศ รักษาดี',
      department: 'อายุรกรรม / หลอดเลือด',
      address: 'โรงพยาบาลสรรพสิทธิประสงค์ (ข้อมูลจำลอง)',
      notes: 'แพทย์ผู้รับผิดชอบคลินิกติดตามอาการขาบวม',
    },
    {
      id: 'U002',
      username: 'doctor2',
      email: 'kanya.md@hospital.demo',
      password: 'demo1234',
      role: 'doctor',
      name: 'พญ. กัญญา ใจงาม',
      department: 'ศัลยกรรมหลอดเลือด',
      address: 'โรงพยาบาลสรรพสิทธิประสงค์ (ข้อมูลจำลอง)',
      notes: 'ดูแลผู้ป่วยหลังผ่าตัดและภาวะบวมน้ำเหลือง',
    },
    {
      id: 'U003',
      username: 'admin',
      email: 'admin@hospital.demo',
      password: 'demo1234',
      role: 'admin',
      name: 'ผู้ดูแลระบบกลาง',
      department: 'ศูนย์เวชระเบียนและไอที',
      address: 'ฝ่ายบริหารข้อมูลผู้ป่วย (ข้อมูลจำลอง)',
      notes: 'จัดการทะเบียนผู้ป่วยและสิทธิ์แพทย์',
    },
  ],
  patients: [
    {
      id: 'P001',
      firstName: 'สมปอง',
      lastName: 'ทดสอบ',
      name: 'นายสมปอง ทดสอบ',
      dob: '1968-04-12',
      gender: 'male',
      phone: '081-000-0001',
      medicalHistory: 'ความดันโลหิตสูง, ผ่าตัดเส้นเลือดขอดขาซ้ายเมื่อ 6 เดือนก่อน (ข้อมูลสังเคราะห์)',
      symptom: 'ขาซ้ายบวมหลังผ่าตัด',
      doctor: 'doctor1',
      registeredAt: '2026-09-10',
    },
    {
      id: 'P002',
      firstName: 'สมศรี',
      lastName: 'ตัวอย่าง',
      name: 'นางสมศรี ตัวอย่าง',
      dob: '1974-08-23',
      gender: 'female',
      phone: '081-000-0002',
      medicalHistory: 'เบาหวานชนิดที่ 2, ภาวะบวมน้ำเหลืองระดับต้นทั้งสองข้าง (ข้อมูลสังเคราะห์)',
      symptom: 'บวมสองข้าง (ติดตามผลยาขับปัสสาวะ)',
      doctor: 'doctor1',
      registeredAt: '2026-10-02',
    },
    {
      id: 'P003',
      firstName: 'วิชัย',
      lastName: 'จำลอง',
      name: 'นายวิชัย จำลอง',
      dob: '1961-11-05',
      gender: 'male',
      phone: '081-000-0003',
      medicalHistory: 'ภาวะหลอดเลือดดำบกพร่องเรื้อรังขาขวา (ข้อมูลสังเคราะห์)',
      symptom: 'ขาขวาบวมเรื้อรัง',
      doctor: 'doctor2',
      registeredAt: '2026-10-18',
    },
    {
      id: 'P004',
      firstName: 'มาลี',
      lastName: 'สมมติ',
      name: 'นางมาลี สมมติ',
      dob: '1980-01-19',
      gender: 'female',
      phone: '081-000-0004',
      medicalHistory: 'ไม่มีโรคประจำตัวร้ายแรง, ติดตามอาการบวมหลังอุบัติเหตุข้อเท้า (ข้อมูลสังเคราะห์)',
      symptom: 'ติดตามอาการหลังรักษา',
      doctor: 'doctor2',
      registeredAt: '2026-11-01',
    },
  ],
  exams: [
    {
      id: 'EX-P001-1',
      patientId: 'P001',
      visitNumber: 1,
      date: '2026-09-15',
      side: 'left',
      symptomSummary: 'ขาซ้ายบวมตึงช่วงเย็น',
      notes: 'วัดครั้งแรกหลังผ่าตัด แนะนำยกขาสูงและสวมถุงน่องทางการแพทย์',
      left: {
        side: 'left',
        jobId: 'demo_p001_v1',
        volumeCm3: 2480.5,
        circumferenceCm: 38.4,
        linearScaleCmPerUnit: 1,
        planes: [
          { centroid: [0, 8, 0], normal: [0, 1, 0], npts: 420 },
          { centroid: [0, 32, 0], normal: [0, 1, 0], npts: 510 },
        ],
        meshName: 'p001_v1_left_cut.ply',
        method: 'watertight (recut confirmed)',
        confirmedCut: true,
        demoSwellingFactor: 1.22,
      },
      extraPhotoCount: 1,
      createdBy: 'doctor1',
    },
    {
      id: 'EX-P001-2',
      patientId: 'P001',
      visitNumber: 2,
      date: '2026-10-18',
      side: 'left',
      symptomSummary: 'อาการบวมเริ่มทรงตัว',
      notes: 'ปริมาตรลดลงเล็กน้อยหลังสวมถุงน่องต่อเนื่อง 1 เดือน',
      left: {
        side: 'left',
        jobId: 'demo_p001_v2',
        volumeCm3: 2315.2,
        circumferenceCm: 36.9,
        linearScaleCmPerUnit: 1,
        planes: [
          { centroid: [0, 8, 0], normal: [0, 1, 0], npts: 420 },
          { centroid: [0, 32, 0], normal: [0, 1, 0], npts: 510 },
        ],
        meshName: 'p001_v2_left_cut.ply',
        method: 'watertight (recut confirmed)',
        confirmedCut: true,
        demoSwellingFactor: 1.12,
      },
      extraPhotoCount: 0,
      createdBy: 'doctor1',
    },
    {
      id: 'EX-P001-3',
      patientId: 'P001',
      visitNumber: 3,
      date: '2026-11-22',
      side: 'both',
      symptomSummary: 'เทียบขาซ้ายกับขาขวาปกติ อาการดีขึ้นชัดเจน',
      notes: 'ปริมาตรขาซ้ายลดลงรวม -13.1% เทียบครั้งแรก ใกล้เคียงขาขวาปกติแล้ว',
      left: {
        side: 'left',
        jobId: 'demo_p001_v3_l',
        volumeCm3: 2154.8,
        circumferenceCm: 35.2,
        linearScaleCmPerUnit: 1,
        planes: [
          { centroid: [0, 8, 0], normal: [0, 1, 0], npts: 420 },
          { centroid: [0, 32, 0], normal: [0, 1, 0], npts: 510 },
        ],
        meshName: 'p001_v3_left_cut.ply',
        method: 'watertight (recut confirmed)',
        confirmedCut: true,
        demoSwellingFactor: 1.03,
      },
      right: {
        side: 'right',
        jobId: 'demo_p001_v3_r',
        volumeCm3: 2088.4,
        circumferenceCm: 34.5,
        linearScaleCmPerUnit: 1,
        planes: [
          { centroid: [0, 8, 0], normal: [0, 1, 0], npts: 420 },
          { centroid: [0, 32, 0], normal: [0, 1, 0], npts: 510 },
        ],
        meshName: 'p001_v3_right_cut.ply',
        method: 'watertight (recut confirmed)',
        confirmedCut: true,
        demoSwellingFactor: 0.99,
      },
      extraPhotoCount: 2,
      createdBy: 'doctor1',
    },
    {
      id: 'EX-P002-1',
      patientId: 'P002',
      visitNumber: 1,
      date: '2026-10-05',
      side: 'both',
      symptomSummary: 'บวมทั้งสองข้าง กดบุ๋มระดับ 2+',
      notes: 'เริ่มปรับขนาดยาขับปัสสาวะ นัดติดตามใน 4 สัปดาห์',
      left: {
        side: 'left',
        jobId: 'demo_p002_v1_l',
        volumeCm3: 2390.0,
        circumferenceCm: 37.5,
        linearScaleCmPerUnit: 1,
        planes: [
          { centroid: [0, 8, 0], normal: [0, 1, 0], npts: 420 },
          { centroid: [0, 32, 0], normal: [0, 1, 0], npts: 510 },
        ],
        meshName: 'p002_v1_left_cut.ply',
        method: 'watertight (recut confirmed)',
        confirmedCut: true,
        demoSwellingFactor: 1.17,
      },
      right: {
        side: 'right',
        jobId: 'demo_p002_v1_r',
        volumeCm3: 2445.6,
        circumferenceCm: 38.1,
        linearScaleCmPerUnit: 1,
        planes: [
          { centroid: [0, 8, 0], normal: [0, 1, 0], npts: 420 },
          { centroid: [0, 32, 0], normal: [0, 1, 0], npts: 510 },
        ],
        meshName: 'p002_v1_right_cut.ply',
        method: 'watertight (recut confirmed)',
        confirmedCut: true,
        demoSwellingFactor: 1.2,
      },
      extraPhotoCount: 0,
      createdBy: 'doctor1',
    },
    {
      id: 'EX-P002-2',
      patientId: 'P002',
      visitNumber: 2,
      date: '2026-11-10',
      side: 'both',
      symptomSummary: 'ขาขวายุบลงเล็กน้อย ขาซ้ายคงที่',
      notes: 'ตอบสนองต่อยาดี นัดประเมินซ้ำเดือนหน้า',
      left: {
        side: 'left',
        jobId: 'demo_p002_v2_l',
        volumeCm3: 2340.1,
        circumferenceCm: 37.0,
        linearScaleCmPerUnit: 1,
        planes: [
          { centroid: [0, 8, 0], normal: [0, 1, 0], npts: 420 },
          { centroid: [0, 32, 0], normal: [0, 1, 0], npts: 510 },
        ],
        meshName: 'p002_v2_left_cut.ply',
        method: 'watertight (recut confirmed)',
        confirmedCut: true,
        demoSwellingFactor: 1.14,
      },
      right: {
        side: 'right',
        jobId: 'demo_p002_v2_r',
        volumeCm3: 2295.4,
        circumferenceCm: 36.6,
        linearScaleCmPerUnit: 1,
        planes: [
          { centroid: [0, 8, 0], normal: [0, 1, 0], npts: 420 },
          { centroid: [0, 32, 0], normal: [0, 1, 0], npts: 510 },
        ],
        meshName: 'p002_v2_right_cut.ply',
        method: 'watertight (recut confirmed)',
        confirmedCut: true,
        demoSwellingFactor: 1.11,
      },
      extraPhotoCount: 1,
      createdBy: 'doctor1',
    },
    {
      id: 'EX-P003-1',
      patientId: 'P003',
      visitNumber: 1,
      date: '2026-10-25',
      side: 'right',
      symptomSummary: 'ขาขวาบวมเรื้อรัง ผิวคล้ำบริเวณตาตุ่ม',
      notes: 'บันทึก baseline สำหรับติดตามการรักษาด้วย compression therapy',
      right: {
        side: 'right',
        jobId: 'demo_p003_v1_r',
        volumeCm3: 2560.3,
        circumferenceCm: 39.2,
        linearScaleCmPerUnit: 1,
        planes: [
          { centroid: [0, 8, 0], normal: [0, 1, 0], npts: 420 },
          { centroid: [0, 32, 0], normal: [0, 1, 0], npts: 510 },
        ],
        meshName: 'p003_v1_right_cut.ply',
        method: 'watertight (recut confirmed)',
        confirmedCut: true,
        demoSwellingFactor: 1.26,
      },
      extraPhotoCount: 0,
      createdBy: 'doctor2',
    },
  ],
  auditLogs: [
    {
      id: 'LOG-001',
      timestamp: '2026-11-22 10:15',
      actor: 'doctor1',
      action: 'CREATE_EXAM',
      target: 'P001',
      detail: 'บันทึกผลตรวจขาครั้งที่ 3 (ซ้าย 2154.8 cm³, ขวา 2088.4 cm³)',
    },
    {
      id: 'LOG-002',
      timestamp: '2026-11-01 09:00',
      actor: 'admin',
      action: 'CREATE_PATIENT',
      target: 'P004',
      detail: 'ลงทะเบียนผู้ป่วยใหม่ นางมาลี สมมติ และมอบหมายให้ doctor2',
    },
  ],
}

function loadDb(): DemoDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_DB))
      return structuredClone(SEED_DB)
    }
    return JSON.parse(raw) as DemoDatabase
  } catch {
    return structuredClone(SEED_DB)
  }
}

function saveDb(db: DemoDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db))
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

function appendLog(
  db: DemoDatabase,
  actor: string,
  action: AuditLog['action'],
  target: string,
  detail: string,
): void {
  const now = new Date()
  const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate(),
  ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes(),
  ).padStart(2, '0')}`
  db.auditLogs.unshift({
    id: `LOG-${Date.now().toString(36).toUpperCase()}`,
    timestamp: stamp,
    actor,
    action,
    target,
    detail,
  })
}

const stripPassword = ({ password: _p, ...u }: StoredAccount): User => u

export function resetDemoDatabase(): void {
  localStorage.removeItem(STORAGE_KEY)
  saveDb(structuredClone(SEED_DB))
}

export async function login(usernameOrEmail: string, password: string): Promise<User> {
  const db = loadDb()
  const q = usernameOrEmail.trim().toLowerCase()
  const match = db.users.find(
    (u) => (u.username.toLowerCase() === q || u.email.toLowerCase() === q) && u.password === password,
  )
  if (!match) {
    throw new Error('ชื่อผู้ใช้ อีเมล หรือรหัสผ่านไม่ถูกต้อง')
  }
  return stripPassword(match)
}

export async function listDoctors(): Promise<User[]> {
  const db = loadDb()
  return db.users.filter((u) => u.role === 'doctor').map(stripPassword)
}

export async function listUsers(): Promise<User[]> {
  const db = loadDb()
  return db.users.map(stripPassword)
}

export async function createUser(
  actor: User,
  payload: { username: string; email: string; password: string; name: string; role: Role },
): Promise<User> {
  const db = loadDb()
  if (db.users.some((u) => u.username.toLowerCase() === payload.username.toLowerCase())) {
    throw new Error('ชื่อผู้ใช้นี้มีอยู่ในระบบแล้ว')
  }
  const nextId = `U${String(db.users.length + 1).padStart(3, '0')}`
  const created: StoredAccount = {
    id: nextId,
    username: payload.username.trim(),
    email: payload.email.trim(),
    password: payload.password,
    name: payload.name.trim(),
    role: payload.role,
    department: payload.role === 'doctor' ? 'คลินิกอายุรกรรม' : 'ผู้ดูแลระบบ',
  }
  db.users.push(created)
  appendLog(db, actor.username, 'CREATE_USER', created.username, `เพิ่มบัญชีผู้ใช้ ${created.name} (${created.role})`)
  saveDb(db)
  return stripPassword(created)
}

export async function deleteUser(actor: User, userId: string): Promise<void> {
  const db = loadDb()
  const target = db.users.find((u) => u.id === userId)
  if (!target) return
  if (target.id === actor.id) {
    throw new Error('ไม่สามารถลบบัญชีของตัวเองที่กำลังใช้งานอยู่ได้')
  }
  db.users = db.users.filter((u) => u.id !== userId)
  appendLog(db, actor.username, 'DELETE_USER', target.username, `ลบบัญชีผู้ใช้ ${target.name}`)
  saveDb(db)
}

export async function updateUserProfile(
  userId: string,
  updates: Partial<Pick<User, 'name' | 'email' | 'address' | 'notes' | 'department'>>,
): Promise<User> {
  const db = loadDb()
  const target = db.users.find((u) => u.id === userId)
  if (!target) throw new Error('ไม่พบข้อมูลบัญชีผู้ใช้')
  Object.assign(target, updates)
  saveDb(db)
  return stripPassword(target)
}

export async function changeUserPassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const db = loadDb()
  const target = db.users.find((u) => u.id === userId)
  if (!target) throw new Error('ไม่พบข้อมูลบัญชีผู้ใช้')
  if (target.password !== currentPassword) {
    throw new Error('รหัสผ่านเดิมไม่ถูกต้อง')
  }
  if (newPassword.length < 6) {
    throw new Error('รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร')
  }
  target.password = newPassword
  saveDb(db)
}

export async function listPatients(user: User, query = ''): Promise<Patient[]> {
  const db = loadDb()
  const q = query.trim().toLowerCase()
  return db.patients
    .filter((p) => user.role === 'admin' || p.doctor === user.username)
    .filter((p) => {
      if (!q) return true
      return [p.id, p.name, p.symptom, p.doctor ?? '', p.registeredAt, p.medicalHistory]
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
}

export async function getPatientById(user: User, patientId: string): Promise<Patient | null> {
  const db = loadDb()
  const p = db.patients.find((x) => x.id === patientId)
  if (!p) return null
  if (user.role !== 'admin' && p.doctor !== user.username) {
    throw new Error('คุณไม่มีสิทธิ์เข้าถึงข้อมูลผู้ป่วยรายนี้ (RBAC 403)')
  }
  return p
}

export async function createPatient(
  actor: User,
  payload: Omit<Patient, 'id' | 'name' | 'registeredAt'>,
): Promise<Patient> {
  const db = loadDb()
  const maxNum = db.patients.reduce((acc, p) => {
    const n = Number.parseInt(p.id.replace(/\D/g, ''), 10)
    return Number.isFinite(n) ? Math.max(acc, n) : acc
  }, 0)
  const id = `P${String(maxNum + 1).padStart(3, '0')}`
  const prefix = payload.gender === 'male' ? 'นาย' : 'นาง/น.ส.'
  const patient: Patient = {
    ...payload,
    id,
    name: `${prefix}${payload.firstName.trim()} ${payload.lastName.trim()}`,
    registeredAt: new Date().toISOString().slice(0, 10),
  }
  db.patients.unshift(patient)
  appendLog(
    db,
    actor.username,
    'CREATE_PATIENT',
    id,
    `ลงทะเบียนผู้ป่วย ${patient.name} (แพทย์ผู้รับผิดชอบ: ${patient.doctor ?? 'ยังไม่ระบุ'})`,
  )
  saveDb(db)
  return patient
}

export async function updatePatient(
  actor: User,
  patientId: string,
  updates: Partial<Omit<Patient, 'id'>>,
): Promise<Patient> {
  const db = loadDb()
  const target = db.patients.find((p) => p.id === patientId)
  if (!target) throw new Error('ไม่พบข้อมูลผู้ป่วย')
  const prevDoctor = target.doctor
  Object.assign(target, updates)
  if (updates.firstName !== undefined || updates.lastName !== undefined) {
    const prefix = target.gender === 'male' ? 'นาย' : 'นาง/น.ส.'
    target.name = `${prefix}${target.firstName.trim()} ${target.lastName.trim()}`
  }
  const action: AuditLog['action'] =
    updates.doctor !== undefined && updates.doctor !== prevDoctor
      ? 'REASSIGN_DOCTOR'
      : 'UPDATE_PATIENT'
  const detail =
    action === 'REASSIGN_DOCTOR'
      ? `เปลี่ยนแพทย์ผู้รับผิดชอบจาก ${prevDoctor ?? 'ไม่มี'} เป็น ${target.doctor ?? 'ไม่มี'}`
      : `แก้ไขข้อมูลทั่วไปของผู้ป่วย ${target.name}`
  appendLog(db, actor.username, action, patientId, detail)
  saveDb(db)
  return target
}

export async function deletePatient(actor: User, patientId: string): Promise<void> {
  const db = loadDb()
  const target = db.patients.find((p) => p.id === patientId)
  if (!target) return
  db.patients = db.patients.filter((p) => p.id !== patientId)
  db.exams = db.exams.filter((e) => e.patientId !== patientId)
  appendLog(db, actor.username, 'DELETE_PATIENT', patientId, `ลบทะเบียนผู้ป่วย ${target.name} และประวัติการตรวจ`)
  saveDb(db)
}

export async function listPatientExams(patientId: string): Promise<ExamRecord[]> {
  const db = loadDb()
  return db.exams
    .filter((e) => e.patientId === patientId)
    .sort((a, b) => b.visitNumber - a.visitNumber)
}

export async function getExamById(examId: string): Promise<ExamRecord | null> {
  const db = loadDb()
  return db.exams.find((e) => e.id === examId) ?? null
}

export async function saveExamRecord(
  actor: User,
  payload: Omit<ExamRecord, 'id' | 'visitNumber' | 'date' | 'createdBy'>,
): Promise<ExamRecord> {
  const db = loadDb()
  const existing = db.exams.filter((e) => e.patientId === payload.patientId)
  const visitNumber = existing.reduce((max, e) => Math.max(max, e.visitNumber), 0) + 1
  const record: ExamRecord = {
    ...payload,
    id: `EX-${payload.patientId}-${visitNumber}-${Date.now().toString(36).slice(-3)}`,
    visitNumber,
    date: new Date().toISOString().slice(0, 10),
    createdBy: actor.username,
  }
  db.exams.push(record)

  const summaryParts: string[] = []
  if (record.left?.volumeCm3) summaryParts.push(`ซ้าย ${record.left.volumeCm3} cm³`)
  if (record.right?.volumeCm3) summaryParts.push(`ขวา ${record.right.volumeCm3} cm³`)

  appendLog(
    db,
    actor.username,
    'CREATE_EXAM',
    payload.patientId,
    `บันทึกผลตรวจครั้งที่ ${visitNumber} (${summaryParts.join(', ') || record.side})`,
  )
  saveDb(db)
  return record
}

export async function deleteExamRecord(actor: User, examId: string): Promise<void> {
  const db = loadDb()
  const target = db.exams.find((e) => e.id === examId)
  if (!target) return
  db.exams = db.exams.filter((e) => e.id !== examId)
  appendLog(
    db,
    actor.username,
    'DELETE_EXAM',
    target.patientId,
    `ลบผลตรวจครั้งที่ ${target.visitNumber} (${target.date})`,
  )
  saveDb(db)
}

export async function listAuditLogs(): Promise<AuditLog[]> {
  const db = loadDb()
  return db.auditLogs
}
