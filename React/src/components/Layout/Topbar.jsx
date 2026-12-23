import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'

// semUsuario: páginas de acesso direto (sem login) não mostram o menu de usuário/Sair
export default function Topbar({ onToggle, semUsuario = false }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [hidden, setHidden] = useState(false)
  const ref = useRef(null)

  const initials = user?.nome
    ? user.nome.split(' ').slice(0, 2).map(n => n[0]).join('').toUpperCase()
    : '?'

  useEffect(() => {
    function close(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  useEffect(() => {
    function onScroll() { setHidden(window.scrollY > 0) }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <header className={`sz-topbar${hidden ? ' sz-topbar-hidden' : ''}`}>
      {/* Hamburger */}
      <button className="sz-topbar-toggle" onClick={onToggle} title="Toggle menu">
        <svg width="20" height="20" fill="currentColor" viewBox="0 0 16 16">
          <path fillRule="evenodd" d="M2.5 12a.5.5 0 0 1 .5-.5h10a.5.5 0 0 1 0 1H3a.5.5 0 0 1-.5-.5zm0-4a.5.5 0 0 1 .5-.5h10a.5.5 0 0 1 0 1H3a.5.5 0 0 1-.5-.5zm0-4a.5.5 0 0 1 .5-.5h10a.5.5 0 0 1 0 1H3a.5.5 0 0 1-.5-.5z"/>
        </svg>
      </button>

      {/* Right side */}
      {!semUsuario && (
      <div className="sz-topbar-right">
        {/* User dropdown */}
        <div style={{ position: 'relative' }} ref={ref}>
          <button
            onClick={() => setOpen(o => !o)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, padding: '4px 8px', borderRadius: 6 }}
          >
            <div className="sz-avatar">{initials}</div>
            <div className="d-none d-sm-block" style={{ textAlign: 'left' }}>
              <div className="sz-user-name">{user?.nome || '—'}</div>
              <div className="sz-user-role">{user?.perfil || ''}</div>
            </div>
            <svg width="12" height="12" fill="#6c757d" viewBox="0 0 16 16" style={{ marginLeft: 2 }}>
              <path d="M7.247 11.14 2.451 5.658C1.885 5.013 2.345 4 3.204 4h9.592a1 1 0 0 1 .753 1.659l-4.796 5.48a1 1 0 0 1-1.506 0z"/>
            </svg>
          </button>

          {open && (
            <div style={{
              position: 'absolute', right: 0, top: 'calc(100% + 4px)',
              background: '#fff', border: '1px solid var(--sz-border)',
              borderRadius: 8, boxShadow: '0 4px 16px rgba(0,0,0,.1)',
              minWidth: 180, zIndex: 9999, padding: '6px 0'
            }}>
              <div style={{ padding: '10px 16px', borderBottom: '1px solid var(--sz-border)' }}>
                <div style={{ fontWeight: 600, fontSize: 13, color: '#343a40' }}>{user?.nome}</div>
                <div style={{ fontSize: 12, color: '#74788d' }}>{user?.email}</div>
              </div>
              <button
                onClick={handleLogout}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  width: '100%', padding: '9px 16px',
                  background: 'none', border: 'none', cursor: 'pointer',
                  fontSize: 13, color: '#f46a6a', textAlign: 'left'
                }}
              >
                <svg width="14" height="14" fill="currentColor" viewBox="0 0 16 16">
                  <path fillRule="evenodd" d="M10 12.5a.5.5 0 0 1-.5.5h-8a.5.5 0 0 1-.5-.5v-9a.5.5 0 0 1 .5-.5h8a.5.5 0 0 1 .5.5v2a.5.5 0 0 0 1 0v-2A1.5 1.5 0 0 0 9.5 2h-8A1.5 1.5 0 0 0 0 3.5v9A1.5 1.5 0 0 0 1.5 14h8a1.5 1.5 0 0 0 1.5-1.5v-2a.5.5 0 0 0-1 0v2z"/>
                  <path fillRule="evenodd" d="M15.854 8.354a.5.5 0 0 0 0-.708l-3-3a.5.5 0 0 0-.708.708L14.293 7.5H5.5a.5.5 0 0 0 0 1h8.793l-2.147 2.146a.5.5 0 0 0 .708.708l3-3z"/>
                </svg>
                Sair
              </button>
            </div>
          )}
        </div>
      </div>
      )}
    </header>
  )
}
