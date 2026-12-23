import { NavLink } from 'react-router-dom'

const NAV = [
  {
    section: 'Suítes',
    items: [
      { to: '/suites/dashboard', label: 'Dashboard', icon: <i className="bx bx-bed" /> },
    ],
  },
  {
    section: 'Perfil',
    items: [
      { to: '/perfil/visitas', label: 'Visitas', icon: <i className="bx bx-calendar-event" /> },
      { to: '/perfil/consumo', label: 'Consumo', icon: <i className="bx bx-cart-alt" /> },
      { to: '/perfil/suites', label: 'Suítes', icon: <i className="bx bx-building-house" /> },
      { to: '/perfil/clientes', label: 'Clientes', icon: <i className="bx bx-id-card" /> },
    ],
  },
  {
    section: 'Sistema',
    items: [
      { to: '/teste-conexao', label: 'Teste de Conexão', icon: <i className="bx bx-data" /> },
    ],
  },
]

// somente (opcional): caminho (ou lista de caminhos) dos únicos itens a exibir no menu
export default function Sidebar({ collapsed, somente }) {
  const nav = somente
    ? [{ section: 'Menu', items: NAV.flatMap((g) => g.items).filter((i) => [].concat(somente).includes(i.to)) }]
    : NAV

  return (
    <div className={`sz-sidebar${collapsed ? ' collapsed' : ''}`}>
      {/* Logo */}
      <div className="sz-logo-box">
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="SCA Soluções" style={{ height: 34 }} />
        {!collapsed && <span className="sz-logo-text">Painel de Indicadores</span>}
      </div>

      {/* Nav */}
      <nav className="sz-nav">
        {nav.map(group => (
          <div key={group.section}>
            {!collapsed && <div className="sz-nav-section">{group.section}</div>}
            {group.items.map(item => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `sz-nav-link${isActive ? ' active' : ''}`}
              >
                <span className="sz-nav-icon">{item.icon}</span>
                {!collapsed && item.label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {!collapsed && (
        <div style={{ padding: '12px 20px', fontSize: '11px', color: '#b0b0b8', borderTop: '1px solid var(--sz-border)' }}>
          v0.1.0
        </div>
      )}
    </div>
  )
}
