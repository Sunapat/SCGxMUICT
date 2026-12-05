import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Activity, KeyRound, ShieldCheck, Stethoscope } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [showForgot, setShowForgot] = useState(false)
  const [forgotEmail, setForgotEmail] = useState('')
  const [forgotSent, setForgotSent] = useState(false)

  const performLogin = async (u: string, p: string) => {
    setErr('')
    setBusy(true)
    try {
      const loggedIn = await login(u, p)
      navigate(loggedIn.role === 'admin' ? '/admin' : '/patients', { replace: true })
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'เข้าสู่ระบบไม่สำเร็จ')
      setBusy(false)
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    void performLogin(username, password)
  }

  const handleForgotSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!forgotEmail.trim()) return
    setForgotSent(true)
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-header">
          <div className="brand-icon lg">
            <Activity size={24} />
          </div>
          <h1>Leg Swelling Monitor</h1>
          <p className="muted-sm">
            ระบบเว็บแอปพลิเคชันติดตามอาการขาบวมและวัดปริมาตร 3 มิติ (SCG × MUICT)
          </p>
        </div>

        {!showForgot ? (
          <>
            <form className="form-stack" onSubmit={handleSubmit}>
              <label className="field">
                <span>ชื่อผู้ใช้ หรือ อีเมล</span>
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="เช่น doctor1 หรือ admin"
                  autoFocus
                />
              </label>

              <label className="field">
                <span>รหัสผ่าน</span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </label>

              {err && <div className="alert alert-err">{err}</div>}

              <button type="submit" className="btn btn-primary btn-full" disabled={busy || !username || !password}>
                {busy ? 'กำลังตรวจสอบสิทธิ์…' : 'เข้าสู่ระบบ'}
              </button>
            </form>

            <div className="row-between" style={{ marginTop: 10 }}>
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setShowForgot(true)
                  setForgotSent(false)
                }}
              >
                <KeyRound size={14} /> ลืมรหัสผ่าน?
              </button>
              <span className="muted-xs">รหัสผ่านทดสอบ: demo1234</span>
            </div>

            <div className="demo-box">
              <div className="demo-box-title">ทดลองใช้งานทันที (1-Click Demo Login)</div>
              <div className="demo-btn-grid">
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={busy}
                  onClick={() => void performLogin('doctor1', 'demo1234')}
                >
                  <Stethoscope size={15} />
                  <span>เข้าสู่ระบบแพทย์ (doctor1)</span>
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={busy}
                  onClick={() => void performLogin('admin', 'demo1234')}
                >
                  <ShieldCheck size={15} />
                  <span>เข้าสู่ระบบแอดมิน (admin)</span>
                </button>
              </div>
              <p className="muted-xs" style={{ marginTop: 8 }}>
                ข้อมูลทั้งหมดในโหมด Demo เป็นข้อมูลสังเคราะห์ (Synthetic Data) เพื่อความปลอดภัยตามมาตรฐาน PDPA และจริยธรรมการวิจัย (IRB)
              </p>
            </div>
          </>
        ) : (
          <div className="form-stack">
            <h3>กู้คืนรหัสผ่าน</h3>
            {forgotSent ? (
              <div className="alert alert-ok">
                ส่งลิงก์สำหรับตั้งรหัสผ่านใหม่ไปยัง <strong>{forgotEmail}</strong> เรียบร้อยแล้ว (จำลอง)
              </div>
            ) : (
              <form className="form-stack" onSubmit={handleForgotSubmit}>
                <label className="field">
                  <span>กรุณากรอกอีเมลที่ลงทะเบียน</span>
                  <input
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="doctor@hospital.demo"
                  />
                </label>
                <button type="submit" className="btn btn-primary btn-full">
                  ส่งอีเมลแก้ไขรหัสผ่าน
                </button>
              </form>
            )}
            <button type="button" className="btn btn-ghost btn-full" onClick={() => setShowForgot(false)}>
              กลับไปหน้าเข้าสู่ระบบ
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
