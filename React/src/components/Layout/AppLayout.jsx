import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import Topbar from './Topbar'

// acessoDireto: página aberta sem login (esconde o menu de usuário/Sair)
// somente: caminho (ou lista de caminhos) dos itens exibidos no menu lateral
export default function AppLayout({ acessoDireto = false, somente }) {
  const [collapsed, setCollapsed] = useState(false)

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      <Sidebar collapsed={collapsed} somente={somente} />

      <div className={`sz-main-wrap${collapsed ? ' collapsed' : ''}`}>
        <Topbar onToggle={() => setCollapsed(c => !c)} collapsed={collapsed} semUsuario={acessoDireto} />

        <main className="sz-content">
          <Outlet />
        </main>

        <footer className="sz-footer">
          <span>© {new Date().getFullYear()} Portal de Indicadores</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            SCA Soluções Hospitalares
          </span>
        </footer>
      </div>
    </div>
  )
}
