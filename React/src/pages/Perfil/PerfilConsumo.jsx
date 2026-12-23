import ReactApexChart from 'react-apexcharts'
import PeriodoFiltro from '../../components/PeriodoFiltro'
import { usePeriodo } from '../../components/usePeriodo'
import TopRankingBarChart from '../../components/TopRankingBarChart'
import { getPerfilConsumo } from '../../api/indicadores'
import { usePerfil, periodoPadrao, moeda, num, pct, tempo, SEGMENTOS } from './perfilUtil'
import { Cabecalho, Painel, DimensaoTabela } from './PerfilUi'

function SegmentoCard({ seg, linha, total }) {
  return (
    <div className="col-md-6 col-xl">
      <div className="card h-100 mb-0" style={{ borderTop: `3px solid ${seg.cor}` }}>
        <div className="card-body">
          <div className="d-flex align-items-center gap-2 mb-1">
            <i className={`bx ${seg.icone}`} style={{ color: seg.cor, fontSize: 20 }} />
            <span className="fw-semibold">{seg.chave}</span>
            <span className="ms-auto badge" style={{ background: seg.cor }}>{pct(linha?.ocupacoes, total)}</span>
          </div>
          <div className="text-muted small mb-2">{seg.desc}</div>
          <div className="d-flex justify-content-between small"><span>Ocupações</span><strong>{num(linha?.ocupacoes)}</strong></div>
          <div className="d-flex justify-content-between small"><span>Ticket médio</span><strong>{moeda(linha?.recebidoMedio)}</strong></div>
          <div className="d-flex justify-content-between small"><span>Consumo médio</span><strong>{moeda(linha?.consumoMedio)}</strong></div>
          <div className="d-flex justify-content-between small"><span>Permanência</span><strong>{tempo(linha?.tempoMedioMin)}</strong></div>
          <div className="d-flex justify-content-between small"><span>Pernoites</span><strong>{pct(linha?.pernoites, linha?.ocupacoes)}</strong></div>
        </div>
      </div>
    </div>
  )
}

export default function PerfilConsumo() {
  const [periodo, setPeriodo] = usePeriodo(periodoPadrao())
  const { dados, carregando } = usePerfil(getPerfilConsumo, periodo)

  const porSeg = Object.fromEntries((dados?.segmentos || []).map((s) => [s.chave, s]))
  const totalOcup = (dados?.segmentos || []).reduce((s, l) => s + l.ocupacoes, 0)
  const grupos = dados?.grupos || []
  const totalGrupos = grupos.reduce((s, g) => s + g.valor, 0)

  return (
    <div>
      <Cabecalho titulo="Perfil · Consumo" subtitulo="Segmentos pela cesta consumida na ocupação" carregando={carregando}>
        <PeriodoFiltro value={periodo} onChange={setPeriodo} />
      </Cabecalho>

      <div className="row g-3 mb-3">
        {SEGMENTOS.map((s) => <SegmentoCard key={s.chave} seg={s} linha={porSeg[s.chave]} total={totalOcup} />)}
      </div>

      <div className="row g-3 mb-3">
        <Painel titulo="Participação dos segmentos" col="col-xl-4">
          <ReactApexChart
            type="donut"
            height={300}
            series={SEGMENTOS.map((s) => porSeg[s.chave]?.ocupacoes ?? 0)}
            options={{ labels: SEGMENTOS.map((s) => s.chave), colors: SEGMENTOS.map((s) => s.cor), legend: { position: 'bottom' } }}
          />
        </Painel>
        <Painel titulo="Faturamento por grupo de produto" col="col-xl-8">
          <TopRankingBarChart
            categories={grupos.map((g) => g.grupo)}
            data={grupos.map((g) => +g.valor.toFixed(2))}
            seriesName="Valor"
            formatter={moeda}
            color="#34c38f"
          />
        </Painel>
      </div>

      <div className="row g-3 mb-3">
        <Painel titulo="Grupos de produto">
          <div className="table-responsive" style={{ maxHeight: 420 }}>
            <table className="table table-sm align-middle mb-0 data-table-sm">
              <thead className="table-light">
                <tr><th>Grupo</th><th>Ocupações</th><th>% das ocupações</th><th>Qtd</th><th>Valor</th><th>% valor</th><th>R$/ocupação</th></tr>
              </thead>
              <tbody>
                {grupos.map((g) => (
                  <tr key={g.grupo}>
                    <td className="fw-medium">{g.grupo}</td>
                    <td>{num(g.ocupacoes)}</td>
                    <td>{pct(g.ocupacoes, totalOcup)}</td>
                    <td>{num(g.quantidade)}</td>
                    <td>{moeda(g.valor)}</td>
                    <td>{pct(g.valor, totalGrupos)}</td>
                    <td>{moeda(g.valor / g.ocupacoes)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Painel>
        <Painel titulo="Top 15 produtos (valor)">
          <div className="table-responsive" style={{ maxHeight: 420 }}>
            <table className="table table-sm align-middle mb-0 data-table-sm">
              <thead className="table-light">
                <tr><th>Produto</th><th>Grupo</th><th>Ocupações</th><th>Qtd</th><th>Valor</th></tr>
              </thead>
              <tbody>
                {(dados?.produtos || []).map((p) => (
                  <tr key={p.produto}>
                    <td className="fw-medium">{p.produto}</td>
                    <td className="text-muted small">{p.grupo}</td>
                    <td>{num(p.ocupacoes)}</td>
                    <td>{num(p.quantidade)}</td>
                    <td>{moeda(p.valor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Painel>
      </div>

      <div className="row g-3 mb-3">
        <Painel titulo="Comprados juntos · Top 15 combinações (para combos e ofertas)">
          <div className="table-responsive">
            <table className="table table-sm align-middle mb-0 data-table-sm">
              <thead className="table-light"><tr><th>Produto A</th><th /><th>Produto B</th><th>Ocupações</th><th>% das ocupações</th></tr></thead>
              <tbody>
                {(dados?.pares || []).map((p) => (
                  <tr key={`${p.produtoA}|${p.produtoB}`}>
                    <td>{p.produtoA}</td>
                    <td className="text-muted">+</td>
                    <td>{p.produtoB}</td>
                    <td>{num(p.ocupacoes)}</td>
                    <td>{pct(p.ocupacoes, totalOcup)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Painel>
        <Painel titulo="Efeito dos cupons promocionais">
          <DimensaoTabela linhas={dados?.cupom} rotulo={(k) => (k ? 'Com cupom' : 'Sem cupom')} cor="#e83e8c" />
          <h6 className="mt-4 mb-2" style={{ fontSize: 13 }}>Cupons mais usados</h6>
          <div className="table-responsive">
            <table className="table table-sm align-middle mb-0 data-table-sm">
              <thead className="table-light"><tr><th>Cupom</th><th>Ocupações</th><th>Ticket médio</th><th>Consumo médio</th></tr></thead>
              <tbody>
                {(dados?.cupons || []).map((c) => (
                  <tr key={c.chave}>
                    <td className="fw-medium">{c.chave}</td>
                    <td>{num(c.ocupacoes)}</td>
                    <td>{moeda(c.recebidoMedio)}</td>
                    <td>{moeda(c.consumoMedio)}</td>
                  </tr>
                ))}
                {!dados?.cupons?.length && <tr><td colSpan={4} className="text-muted text-center">Nenhum cupom no período.</td></tr>}
              </tbody>
            </table>
          </div>
        </Painel>
      </div>
    </div>
  )
}
