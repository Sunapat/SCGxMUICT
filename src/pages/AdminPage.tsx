import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Edit2, History, RotateCcw, Search, Trash2, UserPlus, Users } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import {
  createPatient,
  createUser,
  deletePatient,
  deleteUser,
  listAuditLogs,
  listDoctors,
  listPatients,
  listUsers,
  resetDemoDatabase,
  updatePatient,
} from '../services/api'
import type { AuditLog, Gender, Patient, Role, User } from '../types'

type Tab = 'patients' | 'members' | 'logs'

export default function AdminPage() {
  const { user } = useAuth()
  const [tab, setTab] = useState<Tab>('patients')
  const [patients, setPatients] = useState<Patient[]>([])
  const [doctors, setDoctors] = useState<User[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [query, setQuery] = useState('')
  const [doctorQuery, setDoctorQuery] = useState('')

  // Patient form state (used for both Create and Edit)
  const [editingPatientId, setEditingPatientId] = useState<string | null>(null)
  const [showPatientForm, setShowPatientForm] = useState(false)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [dob, setDob] = useState('1975-01-01')
  const [gender, setGender] = useState<Gender>('male')
  const [phone, setPhone] = useState('')
  const [symptom, setSymptom] = useState('')
  const [medicalHistory, setMedicalHistory] = useState('')
  const [assignedDoctor, setAssignedDoctor] = useState<string | null>(null)

  // New Member form
  const [newUsername, setNewUsername] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newName, setNewName] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newRole, setNewRole] = useState<Role>('doctor')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const reload = async () => {
    if (!user) return
    const [p, d, u, l] = await Promise.all([
      listPatients(user, query),
      listDoctors(),
      listUsers(),
      listAuditLogs(),
    ])
    setPatients(p)
    setDoctors(d)
    setUsers(u)
    setLogs(l)
  }

  useEffect(() => {
    void reload()
  }, [user, query])

  if (!user || user.role !== 'admin') {
    return (
      <div className="card">
        <div className="alert alert-err">เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถเข้าถึงหน้านี้ได้</div>
      </div>
    )
  }

  const openNewPatient = () => {
    setEditingPatientId(null)
    setFirstName('')
    setLastName('')
    setDob('1975-01-01')
    setGender('male')
    setPhone('')
    setSymptom('')
    setMedicalHistory('')
    setAssignedDoctor(null)
    setShowPatientForm(true)
  }

  const openEditPatient = (p: Patient) => {
    setEditingPatientId(p.id)
    setFirstName(p.firstName)
    setLastName(p.lastName)
    setDob(p.dob)
    setGender(p.gender)
    setPhone(p.phone)
    setSymptom(p.symptom)
    setMedicalHistory(p.medicalHistory)
    setAssignedDoctor(p.doctor)
    setShowPatientForm(true)
  }

  const handleSavePatient = async (e: FormEvent) => {
    e.preventDefault()
    setErr('')
    try {
      if (editingPatientId) {
        await updatePatient(user, editingPatientId, {
          firstName,
          lastName,
          dob,
          gender,
          phone,
          symptom,
          medicalHistory,
          doctor: assignedDoctor,
        })
        setMsg(`บันทึกการแก้ไขข้อมูลผู้ป่วย ${editingPatientId} เรียบร้อย`)
      } else {
        const created = await createPatient(user, {
          firstName,
          lastName,
          dob,
          gender,
          phone,
          symptom,
          medicalHistory,
          doctor: assignedDoctor,
        })
        setMsg(`ลงทะเบียนผู้ป่วยใหม่ ${created.id} เรียบร้อย`)
      }
      setShowPatientForm(false)
      await reload()
    } catch (x) {
      setErr(x instanceof Error ? x.message : 'บันทึกไม่สำเร็จ')
    }
  }

  const handleAddMember = async (e: FormEvent) => {
    e.preventDefault()
    setErr('')
    try {
      await createUser(user, {
        username: newUsername,
        email: newEmail,
        name: newName,
        password: newPassword,
        role: newRole,
      })
      setNewUsername('')
      setNewEmail('')
      setNewName('')
      setNewPassword('')
      setMsg('เพิ่มบัญชีสมาชิกใหม่เรียบร้อย')
      await reload()
    } catch (x) {
      setErr(x instanceof Error ? x.message : 'เพิ่มสมาชิกไม่สำเร็จ')
    }
  }

  const filteredDoctors = doctors.filter((d) =>
    `${d.name} ${d.username} ${d.department ?? ''}`.toLowerCase().includes(doctorQuery.toLowerCase()),
  )

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1>ศูนย์จัดการระบบกลาง (Admin Console)</h1>
          <p className="muted-sm">ลงทะเบียนผู้ป่วย กำหนดแพทย์ผู้รับผิดชอบ จัดการบัญชีผู้ใช้ และตรวจสอบ Audit Log</p>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => {
            if (window.confirm('รีเซ็ตข้อมูล Demo กลับเป็นค่าเริ่มต้นทั้งหมด?')) {
              resetDemoDatabase()
              void reload()
              setMsg('รีเซ็ตฐานข้อมูล Demo เรียบร้อย')
            }
          }}
        >
          <RotateCcw size={14} />
          <span>รีเซ็ตข้อมูล Demo</span>
        </button>
      </div>

      {msg && <div className="alert alert-ok">{msg}</div>}
      {err && <div className="alert alert-err">{err}</div>}

      <div className="side-tabs">
        <button type="button" className={`side-tab ${tab === 'patients' ? 'active' : ''}`} onClick={() => setTab('patients')}>
          <Users size={15} /> ฐานข้อมูลผู้ป่วยกลาง ({patients.length})
        </button>
        <button type="button" className={`side-tab ${tab === 'members' ? 'active' : ''}`} onClick={() => setTab('members')}>
          <UserPlus size={15} /> จัดการบัญชีสมาชิก ({users.length})
        </button>
        <button type="button" className={`side-tab ${tab === 'logs' ? 'active' : ''}`} onClick={() => setTab('logs')}>
          <History size={15} /> ประวัติการแก้ไข (Audit Logs)
        </button>
      </div>

      {tab === 'patients' && (
        <>
          {showPatientForm && (
            <section className="card">
              <div className="row-between">
                <h3>{editingPatientId ? `แก้ไขข้อมูลผู้ป่วย (${editingPatientId})` : 'ลงทะเบียนผู้ป่วยใหม่'}</h3>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowPatientForm(false)}>
                  ยกเลิก
                </button>
              </div>
              <form className="form-stack" onSubmit={(e) => void handleSavePatient(e)}>
                <div className="form-grid-3">
                  <label className="field">
                    <span>ชื่อ</span>
                    <input required value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                  </label>
                  <label className="field">
                    <span>นามสกุล</span>
                    <input required value={lastName} onChange={(e) => setLastName(e.target.value)} />
                  </label>
                  <label className="field">
                    <span>วัน/เดือน/ปี เกิด</span>
                    <input type="date" required value={dob} onChange={(e) => setDob(e.target.value)} />
                  </label>
                </div>

                <div className="form-grid-3">
                  <label className="field">
                    <span>เพศ</span>
                    <select value={gender} onChange={(e) => setGender(e.target.value as Gender)}>
                      <option value="male">ชาย</option>
                      <option value="female">หญิง</option>
                    </select>
                  </label>
                  <label className="field">
                    <span>เบอร์โทรศัพท์</span>
                    <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="08x-xxx-xxxx" />
                  </label>
                  <label className="field">
                    <span>อาการ/โรคโดยสังเขป</span>
                    <input required value={symptom} onChange={(e) => setSymptom(e.target.value)} />
                  </label>
                </div>

                <label className="field">
                  <span>ประวัติการแพทย์</span>
                  <textarea rows={2} value={medicalHistory} onChange={(e) => setMedicalHistory(e.target.value)} />
                </label>

                <div className="doctor-picker">
                  <div className="row-between">
                    <strong>เลือกแพทย์ผู้รับผิดชอบ (สามารถเว้นว่างได้หากยังไม่มีคิวแพทย์)</strong>
                    <span className="tag">
                      เลือกอยู่: {doctors.find((d) => d.username === assignedDoctor)?.name ?? 'ยังไม่ระบุ'}
                    </span>
                  </div>
                  <input
                    placeholder="ค้นหารายชื่อแพทย์…"
                    value={doctorQuery}
                    onChange={(e) => setDoctorQuery(e.target.value)}
                  />
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>ชื่อนายแพทย์</th>
                          <th>แผนก</th>
                          <th className="text-right">เลือก</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredDoctors.map((d) => (
                          <tr key={d.id}>
                            <td>{d.name}</td>
                            <td>{d.department ?? '-'}</td>
                            <td className="text-right">
                              <button
                                type="button"
                                className={`btn btn-sm ${assignedDoctor === d.username ? 'btn-primary' : 'btn-ghost'}`}
                                onClick={() => setAssignedDoctor(assignedDoctor === d.username ? null : d.username)}
                              >
                                {assignedDoctor === d.username ? 'เลือกแล้ว' : 'เลือก'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="row-end">
                  <button type="submit" className="btn btn-primary">
                    {editingPatientId ? 'บันทึกการแก้ไขผู้ป่วย' : 'ยืนยันลงทะเบียนผู้ป่วย'}
                  </button>
                </div>
              </form>
            </section>
          )}

          <section className="card">
            <div className="row-between">
              <div className="search-box" style={{ flex: 1 }}>
                <Search size={16} />
                <input
                  placeholder="ค้นหาผู้ป่วย รหัส / ชื่อ / แพทย์ / อาการ…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <button type="button" className="btn btn-primary" onClick={openNewPatient}>
                <UserPlus size={16} /> ลงทะเบียนผู้ป่วยใหม่
              </button>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>รหัส</th>
                    <th>ชื่อผู้ป่วย</th>
                    <th>แพทย์เจ้าของไข้</th>
                    <th>วันที่ลงทะเบียน</th>
                    <th>อาการ/โรค</th>
                    <th className="text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody>
                  {patients.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <code className="code-pill">{p.id}</code>
                      </td>
                      <td>
                        <Link to={`/patients/${p.id}`} style={{ fontWeight: 600 }}>
                          {p.name}
                        </Link>
                      </td>
                      <td>{doctors.find((d) => d.username === p.doctor)?.name ?? p.doctor ?? 'ไม่มี'}</td>
                      <td>{p.registeredAt}</td>
                      <td>{p.symptom}</td>
                      <td className="text-right">
                        <div className="row-end">
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => openEditPatient(p)}>
                            <Edit2 size={14} /> แก้ไข
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-ghost btn-sm"
                            onClick={async () => {
                              if (!window.confirm(`ยืนยันลบข้อมูลผู้ป่วย ${p.name}?`)) return
                              await deletePatient(user, p.id)
                              await reload()
                            }}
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
          </section>
        </>
      )}

      {tab === 'members' && (
        <div className="report-grid">
          <section className="card">
            <h3>เพิ่มบัญชีสมาชิกใหม่</h3>
            <form className="form-stack" onSubmit={(e) => void handleAddMember(e)}>
              <label className="field">
                <span>ชื่อ-นามสกุล</span>
                <input required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="เช่น นพ. สมชาย ใจดี" />
              </label>
              <label className="field">
                <span>ชื่อผู้ใช้ (Username)</span>
                <input required value={newUsername} onChange={(e) => setNewUsername(e.target.value)} placeholder="doctor3" />
              </label>
              <label className="field">
                <span>อีเมล</span>
                <input type="email" required value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
              </label>
              <label className="field">
                <span>รหัสผ่านเริ่มต้น</span>
                <input type="password" required minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
              </label>
              <label className="field">
                <span>บทบาท (Role)</span>
                <select value={newRole} onChange={(e) => setNewRole(e.target.value as Role)}>
                  <option value="doctor">แพทย์ (Doctor)</option>
                  <option value="admin">แอดมิน (Admin)</option>
                </select>
              </label>
              <button type="submit" className="btn btn-primary">
                เพิ่มสมาชิก
              </button>
            </form>
          </section>

          <section className="card">
            <h3>รายชื่อสมาชิกในระบบ</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>รหัส</th>
                    <th>ชื่อ / Username</th>
                    <th>อีเมล</th>
                    <th>บทบาท</th>
                    <th className="text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td>{u.id}</td>
                      <td>
                        <strong>{u.name}</strong>
                        <div className="muted-xs">@{u.username}</div>
                      </td>
                      <td>{u.email}</td>
                      <td>
                        <span className="role-tag">{u.role}</span>
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          className="btn btn-danger-ghost btn-sm"
                          disabled={u.id === user.id}
                          onClick={async () => {
                            if (!window.confirm(`ลบบัญชี ${u.name}?`)) return
                            await deleteUser(user, u.id)
                            await reload()
                          }}
                        >
                          <Trash2 size={14} /> ลบ
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === 'logs' && (
        <section className="card">
          <h3>บันทึกประวัติการแก้ไขระบบ (Audit Trail)</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>เวลา</th>
                  <th>ผู้ดำเนินการ</th>
                  <th>เหตุการณ์</th>
                  <th>เป้าหมาย</th>
                  <th>รายละเอียด</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td>{l.timestamp}</td>
                    <td>@{l.actor}</td>
                    <td>
                      <code className="code-pill">{l.action}</code>
                    </td>
                    <td>{l.target}</td>
                    <td>{l.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}
