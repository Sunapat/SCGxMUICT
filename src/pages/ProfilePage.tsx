import { useState, type FormEvent } from 'react'
import { KeyRound, Save } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { changeUserPassword, updateUserProfile } from '../services/api'

export default function ProfilePage() {
  const { user, refreshUser } = useAuth()
  const [name, setName] = useState(user?.name ?? '')
  const [email, setEmail] = useState(user?.email ?? '')
  const [address, setAddress] = useState(user?.address ?? '')
  const [notes, setNotes] = useState(user?.notes ?? '')

  const [curPass, setCurPass] = useState('')
  const [newPass, setNewPass] = useState('')
  const [confirmPass, setConfirmPass] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  if (!user) return null

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault()
    setMsg('')
    setErr('')
    try {
      const updated = await updateUserProfile(user.id, { name, email, address, notes })
      refreshUser(updated)
      setMsg('อัปเดตข้อมูลบัญชีผู้ใช้เรียบร้อยแล้ว')
    } catch (x) {
      setErr(x instanceof Error ? x.message : 'อัปเดตไม่สำเร็จ')
    }
  }

  const handleChangePass = async (e: FormEvent) => {
    e.preventDefault()
    setMsg('')
    setErr('')
    if (newPass !== confirmPass) {
      setErr('รหัสผ่านใหม่และการยืนยันไม่ตรงกัน')
      return
    }
    try {
      await changeUserPassword(user.id, curPass, newPass)
      setCurPass('')
      setNewPass('')
      setConfirmPass('')
      setMsg('เปลี่ยนรหัสผ่านเรียบร้อยแล้ว')
    } catch (x) {
      setErr(x instanceof Error ? x.message : 'เปลี่ยนรหัสผ่านไม่สำเร็จ')
    }
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1>ข้อมูลบัญชีผู้ใช้ ({user.username})</h1>
          <p className="muted-sm">บทบาท: {user.role === 'admin' ? 'ผู้ดูแลระบบ (Admin)' : 'แพทย์ (Doctor)'}</p>
        </div>
      </div>

      {msg && <div className="alert alert-ok">{msg}</div>}
      {err && <div className="alert alert-err">{err}</div>}

      <div className="report-grid">
        <section className="card">
          <h3>แก้ไขข้อมูลทั่วไป</h3>
          <form className="form-stack" onSubmit={(e) => void handleSaveProfile(e)}>
            <label className="field">
              <span>ชื่อ-นามสกุล</span>
              <input value={name} onChange={(e) => setName(e.target.value)} required />
            </label>
            <label className="field">
              <span>อีเมล</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </label>
            <label className="field">
              <span>ที่อยู่ / หน่วยงาน</span>
              <input value={address} onChange={(e) => setAddress(e.target.value)} />
            </label>
            <label className="field">
              <span>ข้อมูลอื่นๆ</span>
              <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </label>
            <button type="submit" className="btn btn-primary">
              <Save size={15} /> ตกลงแก้ไขข้อมูล
            </button>
          </form>
        </section>

        <section className="card">
          <h3>เปลี่ยนรหัสผ่าน</h3>
          <form className="form-stack" onSubmit={(e) => void handleChangePass(e)}>
            <label className="field">
              <span>รหัสผ่านเดิม</span>
              <input type="password" required value={curPass} onChange={(e) => setCurPass(e.target.value)} />
            </label>
            <label className="field">
              <span>รหัสผ่านใหม่ (อย่างน้อย 6 ตัวอักษร)</span>
              <input type="password" required minLength={6} value={newPass} onChange={(e) => setNewPass(e.target.value)} />
            </label>
            <label className="field">
              <span>ยืนยันรหัสผ่านใหม่</span>
              <input type="password" required minLength={6} value={confirmPass} onChange={(e) => setConfirmPass(e.target.value)} />
            </label>
            <button type="submit" className="btn btn-outline">
              <KeyRound size={15} /> บันทึกรหัสผ่านใหม่
            </button>
          </form>
        </section>
      </div>
    </div>
  )
}
