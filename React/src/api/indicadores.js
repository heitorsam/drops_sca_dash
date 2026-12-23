import client from './client'

export const getConexao = () => client.get('/teste/conexao')
export const getBancos = () => client.get('/teste/bancos')
export const getTabelas = (params) => client.get('/teste/tabelas', { params })
export const getSelect = (params) => client.get('/teste/select', { params })
export const getSuitesDashboard = (params) => client.get('/suites/dashboard', { params })

export const getPerfilVisitas = (params) => client.get('/perfil/visitas', { params })
export const getPerfilVisitasPrevisao = () => client.get('/perfil/visitas/previsao')
export const getPerfilConsumo = (params) => client.get('/perfil/consumo', { params })
export const getPerfilSuites = (params) => client.get('/perfil/suites', { params })
export const getPerfilClientes = () => client.get('/perfil/clientes')
