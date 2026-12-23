import { Routes, Route, Navigate } from 'react-router-dom'
import AppLayout from './components/Layout/AppLayout'
import TesteConexao from './pages/TesteConexao/TesteConexao'
import SuitesDashboard from './pages/Suites/SuitesDashboard'
import PerfilVisitas from './pages/Perfil/PerfilVisitas'
import PerfilConsumo from './pages/Perfil/PerfilConsumo'
import PerfilSuites from './pages/Perfil/PerfilSuites'
import PerfilClientes from './pages/Perfil/PerfilClientes'

// Login ainda não implementado: páginas abertas (acessoDireto esconde o menu de usuário)
export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout acessoDireto />}>
        <Route index element={<Navigate to="/suites/dashboard" replace />} />
        <Route path="suites/dashboard" element={<SuitesDashboard />} />
        <Route path="perfil/visitas" element={<PerfilVisitas />} />
        <Route path="perfil/consumo" element={<PerfilConsumo />} />
        <Route path="perfil/suites" element={<PerfilSuites />} />
        <Route path="perfil/clientes" element={<PerfilClientes />} />
        <Route path="teste-conexao" element={<TesteConexao />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
