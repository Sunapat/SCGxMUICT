import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Activity, FileText, LogOut, ShieldCheck, User as UserIcon, Users } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { computeEnabled } from '../services/computeClient'

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  if (!user) return null

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <Link to={user.role === 'admin' ? '/admin' : '/patients'} className="brand">
            <span className="brand-icon">
              <Activity size={18} />
            </span>
            <div>
              <div className="brand-title">Leg Swelling Monitor</div>
              <div className="brand-sub">SCG × MUICT 3D Clinical Volume</div>
            </div>
          </Link>

          <nav className="topnav">
            <NavLink to="/patients" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
              <Users size={16} />
              <span>ผู้ป่วยในความดูแล</span>
            </NavLink>
            <NavLink to="/reports" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
              <FileText size={16} />
              <span>สร้างรายงาน PDF</span>
            </NavLink>
            {user.role === 'admin' && (
              <NavLink to="/admin" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
                <ShieldCheck size={16} />
                <span>ระบบแอดมิน</span>
              </NavLink>
            )}
          </nav>

          <div className="topbar-right">
            <span className={`mode-pill ${computeEnabled ? 'mode-live' : 'mode-demo'}`}>
              {computeEnabled ? 'GPU Compute Live' : 'Demo Mode (Synthetic)'}
            </span>
            <Link to="/profile" className="user-chip" title="ข้อมูลบัญชีผู้ใช้">
              <UserIcon size={15} />
              <span>{user.name}</span>
              <span className="role-tag">{user.role}</span>
            </Link>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
              <LogOut size={15} />
              <span>ออกจากระบบ</span>
            </button>
          </div>
        </div>
      </header>

      <main className="main-container">
        <Outlet />
      </main>
    </div>
  )
}
