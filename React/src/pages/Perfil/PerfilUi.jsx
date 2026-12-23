import { moeda, num, pct, tempo } from './perfilUtil'

export function Cabecalho({ titulo, subtitulo, carregando, children }) {
  return (
    <>
      <div className="d-flex align-items-center justify-content-between mb-3">
        <div>
          <h4 className="mb-0">{titulo}</h4>
          {subtitulo && <small className="text-muted">{subtitulo}</small>}
        </div>
        {carregando && <span className="text-muted small">Carregando...</span>}
      </div>
      {children && (
        <div className="card mb-3">
          <div className="card-body row g-2 align-items-end">{children}</div>
        </div>
      )}
    </>
  )
}

export function Painel({ titulo, col = 'col-xl-6', children, acao }) {
  return (
    <div className={col}>
      <div className="card h-100">
        <div className="card-body">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="card-title mb-0" style={{ fontSize: 14 }}>{titulo}</h5>
            {acao}
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}

// Tabela compacta de um recorte (modalidade, turno, dia...) com barra de participação
export function DimensaoTabela({ linhas = [], rotulo = (k) => k, cor = '#556ee6' }) {
  const total = linhas.reduce((s, l) => s + l.ocupacoes, 0)
  const maxTicket = Math.max(...linhas.map((l) => l.recebidoMedio ?? 0))
  return (
    <div className="table-responsive">
      <table className="table table-sm align-middle mb-0 data-table-sm">
        <thead className="table-light">
          <tr>
            <th />
            <th style={{ minWidth: 130 }}>Ocupações</th>
            <th>Ticket médio</th>
            <th>Consumo médio</th>
            <th>Permanência</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.chave}>
              <td className="fw-medium">{rotulo(l.chave)}</td>
              <td>
                <div className="d-flex align-items-center gap-2">
                  <div className="progress flex-grow-1" style={{ height: 6 }}>
                    <div className="progress-bar" style={{ width: pct(l.ocupacoes, total), background: cor }} />
                  </div>
                  <span className="small text-nowrap">{num(l.ocupacoes)} · {pct(l.ocupacoes, total)}</span>
                </div>
              </td>
              <td className={l.recebidoMedio === maxTicket ? 'fw-bold text-success' : ''}>{moeda(l.recebidoMedio)}</td>
              <td>{moeda(l.consumoMedio)}</td>
              <td>{tempo(l.tempoMedioMin)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
