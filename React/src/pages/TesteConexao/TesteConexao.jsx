import { useEffect, useMemo, useState } from 'react'
import { toast } from 'react-toastify'
import StatCard from '../../components/StatCard'
import DataTable from '../../components/DataTable'
import { getConexao, getBancos, getTabelas, getSelect } from '../../api/indicadores'

// Padrão de resposta do backend: codAcao 0 = ok, 4 = erro (msgInterna traz o detalhe)
async function chamar(fn, params) {
  const { data } = await fn(params)
  if (data.codAcao !== 0) throw new Error(data.msgInterna || data.msgExterna)
  return data
}

const formata = (v) => {
  if (v === null || v === undefined) return '—'
  if (typeof v === 'boolean') return v ? 'Sim' : 'Não'
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

export default function TesteConexao() {
  const [info, setInfo] = useState(null)
  const [erroConexao, setErroConexao] = useState('')
  const [bancos, setBancos] = useState([])
  const [banco, setBanco] = useState('')
  const [tabelas, setTabelas] = useState([])
  const [tabela, setTabela] = useState('')
  const [resultado, setResultado] = useState(null)
  const [carregando, setCarregando] = useState(false)

  useEffect(() => {
    chamar(getConexao)
      .then((d) => setInfo(d.lista[0]))
      .then(() => chamar(getBancos))
      .then((d) => setBancos(d.lista.map((b) => b.banco)))
      .catch((e) => setErroConexao(e.message))
  }, [])

  useEffect(() => {
    setTabelas([]); setTabela(''); setResultado(null)
    if (!banco) return
    chamar(getTabelas, { banco })
      .then((d) => setTabelas(d.lista))
      .catch((e) => toast.error(e.message))
  }, [banco])

  const executar = async () => {
    const [esquema, nome] = tabela.split('|')
    setCarregando(true)
    try {
      const d = await chamar(getSelect, { banco, esquema, tabela: nome, top: 100 })
      setResultado(d)
    } catch (e) {
      toast.error(e.message)
    } finally {
      setCarregando(false)
    }
  }

  const colunas = useMemo(() => (resultado?.colunas || []).map((c) => ({
    header: c, accessor: c, cell: (row) => formata(row[c]),
  })), [resultado])

  return (
    <div>
      <div className="d-flex align-items-center justify-content-between mb-3">
        <h4 className="mb-0">Teste de Conexão · SQL Server</h4>
        {info && <span className="badge bg-success">Conectado</span>}
        {erroConexao && <span className="badge bg-danger">Sem conexão</span>}
      </div>

      {erroConexao && (
        <div className="alert alert-danger"><strong>Falha ao conectar:</strong> {erroConexao}</div>
      )}

      {info && (
        <div className="row g-3 mb-3">
          <div className="col-md-3"><StatCard title="Servidor" value={info.servidor} icon="bx-server" /></div>
          <div className="col-md-3"><StatCard title="Usuário" value={info.usuario} icon="bx-user" color="info" /></div>
          <div className="col-md-3"><StatCard title="Versão" value={info.versao} icon="bx-chip" color="warning" /></div>
          <div className="col-md-3"><StatCard title="Edição" value={info.edicao} icon="bx-package" color="success" /></div>
        </div>
      )}

      <div className="card">
        <div className="card-body">
          <div className="row g-2 align-items-end mb-3">
            <div className="col-md-4">
              <label className="form-label">Banco</label>
              <select className="form-select" value={banco} onChange={(e) => setBanco(e.target.value)} disabled={!bancos.length}>
                <option value="">Selecione...</option>
                {bancos.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>
            <div className="col-md-5">
              <label className="form-label">Tabela / View ({tabelas.length})</label>
              <select className="form-select" value={tabela} onChange={(e) => setTabela(e.target.value)} disabled={!tabelas.length}>
                <option value="">Selecione...</option>
                {tabelas.map((t) => (
                  <option key={`${t.esquema}.${t.tabela}`} value={`${t.esquema}|${t.tabela}`}>
                    {t.esquema}.{t.tabela}{t.tipo === 'VIEW' ? ' (view)' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-3">
              <button className="btn btn-primary w-100" onClick={executar} disabled={!tabela || carregando}>
                {carregando ? 'Consultando...' : 'SELECT TOP 100'}
              </button>
            </div>
          </div>

          {resultado && <DataTable columns={colunas} data={resultado.lista} defaultPageSize={20} />}
        </div>
      </div>
    </div>
  )
}
