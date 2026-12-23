import { useMemo, useState } from 'react'
import DataTable from '../../components/DataTable'
import { getPerfilClientes } from '../../api/indicadores'
import { usePerfil, moeda, num, pct, data, TURNO_CURTO } from './perfilUtil'
import { Cabecalho } from './PerfilUi'

/*
 * Segmentação RFM simplificada (recência × frequência), sobre todo o histórico:
 *   VIP         4+ visitas e última há até 90 dias
 *   Recorrente  2-3 visitas e última há até 90 dias
 *   Novo        1 visita há até 90 dias
 *   Em risco    2+ visitas, última entre 91 e 180 dias  -> campanha de reativação
 *   Inativo     demais (sumiu há mais de 180 dias, ou veio 1x há mais de 90)
 */
const RFM = [
  { chave: 'VIP', cor: '#556ee6', icone: 'bx-crown', desc: '4+ visitas, ativo (≤ 90 dias)' },
  { chave: 'Recorrente', cor: '#34c38f', icone: 'bx-repeat', desc: '2–3 visitas, ativo (≤ 90 dias)' },
  { chave: 'Novo', cor: '#50a5f1', icone: 'bx-user-plus', desc: '1 visita nos últimos 90 dias' },
  { chave: 'Em risco', cor: '#f1b44c', icone: 'bx-error', desc: '2+ visitas, sumiu há 91–180 dias' },
  { chave: 'Inativo', cor: '#adb5bd', icone: 'bx-moon', desc: 'Sem visita há mais de 180 dias' },
]
const COR = Object.fromEntries(RFM.map((r) => [r.chave, r.cor]))

function segmentar(c) {
  if (c.recenciaDias <= 90) return c.visitas >= 4 ? 'VIP' : c.visitas >= 2 ? 'Recorrente' : 'Novo'
  if (c.recenciaDias <= 180 && c.visitas >= 2) return 'Em risco'
  return 'Inativo'
}

const COLUNAS = [
  { header: 'Segmento', accessor: 'segmento', cell: (c) => <span className="badge" style={{ background: COR[c.segmento] }}>{c.segmento}</span> },
  { header: 'Nome', accessor: 'nome', width: 180 },
  { header: 'CPF', accessor: 'documento' },
  { header: 'Telefone', accessor: 'telefone' },
  { header: 'E-mail', accessor: 'email' },
  { header: 'Visitas', accessor: 'visitas' },
  { header: 'Última visita', accessor: 'ultima', cell: (c) => `${data(c.ultima)} (${c.recenciaDias}d)` },
  { header: 'Cliente desde', accessor: 'primeira', cell: (c) => data(c.primeira) },
  { header: 'Total gasto', accessor: 'totalRecebido', cell: (c) => moeda(c.totalRecebido) },
  { header: 'Ticket médio', accessor: 'ticketMedio', cell: (c) => moeda(c.ticketMedio) },
  { header: 'Consumo médio', accessor: 'consumoMedio', cell: (c) => moeda(c.consumoMedio) },
  { header: 'Suíte favorita', accessor: 'suiteFavorita' },
  { header: 'Turno favorito', accessor: 'turnoFavorito', cell: (c) => TURNO_CURTO[c.turnoFavorito] ?? '—' },
]

export default function PerfilClientes() {
  const { dados, carregando } = usePerfil(getPerfilClientes)
  const [filtro, setFiltro] = useState('')

  const todos = useMemo(() => (dados?.lista || []).map((c) => ({ ...c, segmento: segmentar(c) })), [dados])
  const resumo = useMemo(() => Object.fromEntries(RFM.map((r) => {
    const g = todos.filter((c) => c.segmento === r.chave)
    return [r.chave, { qtd: g.length, gasto: g.reduce((s, c) => s + c.totalRecebido, 0) }]
  })), [todos])
  const gastoTotal = todos.reduce((s, c) => s + c.totalRecebido, 0)
  const lista = filtro ? todos.filter((c) => c.segmento === filtro) : todos

  return (
    <div>
      <Cabecalho
        titulo="Perfil · Clientes identificados"
        subtitulo="Pessoas reconhecidas pelo CPF da reserva ou pelo cadastro de cliente vinculado à ocupação (todo o histórico)"
        carregando={carregando}
      />

      <div className="alert alert-warning py-2 small">
        <i className="bx bx-shield-quarter me-1" />
        <strong>LGPD:</strong> nenhum cliente tem consentimento de comunicação registrado (WhatsApp / e-mail).
        Use esta lista para análise; para disparos individuais, colete o opt-in antes.
      </div>

      <div className="row g-3 mb-3">
        {RFM.map((r) => (
          <div className="col-md-6 col-xl" key={r.chave}>
            <div
              className="card h-100 mb-0"
              role="button"
              onClick={() => setFiltro(filtro === r.chave ? '' : r.chave)}
              style={{ borderTop: `3px solid ${r.cor}`, outline: filtro === r.chave ? `2px solid ${r.cor}` : 'none' }}
            >
              <div className="card-body">
                <div className="d-flex align-items-center gap-2 mb-1">
                  <i className={`bx ${r.icone}`} style={{ color: r.cor, fontSize: 20 }} />
                  <span className="fw-semibold">{r.chave}</span>
                  <span className="ms-auto fs-5 fw-bold">{num(resumo[r.chave]?.qtd)}</span>
                </div>
                <div className="text-muted small mb-2">{r.desc}</div>
                <div className="d-flex justify-content-between small">
                  <span>Gasto acumulado</span>
                  <strong>{moeda(resumo[r.chave]?.gasto)} · {pct(resumo[r.chave]?.gasto, gastoTotal)}</strong>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="card-body">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="card-title mb-0" style={{ fontSize: 14 }}>
              {filtro ? `Clientes · ${filtro}` : 'Todos os clientes identificados'} ({num(lista.length)})
            </h5>
            {filtro && <button className="btn btn-sm btn-outline-secondary" onClick={() => setFiltro('')}>Limpar filtro</button>}
          </div>
          <DataTable columns={COLUNAS} data={lista} defaultPageSize={20} searchPlaceholder="Buscar nome, telefone, e-mail..." />
        </div>
      </div>
    </div>
  )
}
