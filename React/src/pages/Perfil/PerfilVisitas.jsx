import { useMemo, useState } from 'react'
import ReactApexChart from 'react-apexcharts'
import StatCard from '../../components/StatCard'
import PeriodoFiltro from '../../components/PeriodoFiltro'
import { usePeriodo } from '../../components/usePeriodo'
import { getPerfilVisitas } from '../../api/indicadores'
import {
  usePerfil, periodoPadrao,
  moeda, num, pct, tempo, MODO, CONDUCAO, TURNO, DIA,
} from './perfilUtil'
import { Cabecalho, Painel, DimensaoTabela } from './PerfilUi'
import VisitasPorDia from './VisitasPorDia'

const METRICAS_MAPA = [
  { value: 'ocupacoes', label: 'Ocupações' },
  { value: 'consumoMedio', label: 'Consumo médio (R$)' },
]

export default function PerfilVisitas() {
  const [periodo, setPeriodo] = usePeriodo(periodoPadrao())
  const [metrica, setMetrica] = useState('ocupacoes')
  const { dados, carregando } = usePerfil(getPerfilVisitas, periodo)
  const r = dados?.resumo

  // Mapa de calor: linhas = dias da semana, colunas = horas
  const mapa = useMemo(() => {
    const cel = {}
    ;(dados?.mapa || []).forEach((c) => { cel[`${c.dia}-${c.hora}`] = c })
    return [7, 6, 5, 4, 3, 2, 1].map((d) => ({
      name: DIA[d].slice(0, 3),
      data: Array.from({ length: 24 }, (_, h) => ({
        x: `${String(h).padStart(2, '0')}h`,
        y: +(cel[`${d}-${h}`]?.[metrica] ?? 0).toFixed(metrica === 'ocupacoes' ? 0 : 2),
      })),
    }))
  }, [dados, metrica])

  const totalPgto = (dados?.pagamento || []).reduce((s, p) => s + p.valor, 0)

  return (
    <div>
      <Cabecalho titulo="Perfil · Visitas" subtitulo="Quando, como e por quanto tempo o cliente vem (todas as ocupações finalizadas)" carregando={carregando}>
        <PeriodoFiltro value={periodo} onChange={setPeriodo} />
      </Cabecalho>

      <div className="row g-3 mb-3">
        <div className="col-md-4 col-xl-2"><StatCard title="Ocupações" value={num(r?.ocupacoes)} icon="bx-bed" /></div>
        <div className="col-md-4 col-xl-2"><StatCard title="Ticket médio" value={moeda(r?.recebidoMedio)} icon="bx-receipt" color="success" /></div>
        <div className="col-md-4 col-xl-2"><StatCard title="Consumo médio" value={moeda(r?.consumoMedio)} icon="bx-cart" color="success" /></div>
        <div className="col-md-4 col-xl-2"><StatCard title="Permanência média" value={tempo(r?.tempoMedioMin)} icon="bx-time-five" color="warning" /></div>
        <div className="col-md-4 col-xl-2"><StatCard title="Pernoites" value={r ? `${num(r.pernoites)} · ${pct(r.pernoites, r.ocupacoes)}` : '—'} icon="bx-moon" color="info" /></div>
        <div className="col-md-4 col-xl-2"><StatCard title="Via reserva / cupom" value={r ? `${pct(r.viaReserva, r.ocupacoes)} / ${pct(r.comCupom, r.ocupacoes)}` : '—'} icon="bx-purchase-tag" color="primary" /></div>
      </div>

      <div className="row g-3 mb-3">
        <VisitasPorDia />
        <Painel
          col="col-12"
          titulo="Mapa de calor · dia da semana × hora de entrada"
          acao={
            <select className="form-select form-select-sm" style={{ width: 200 }} value={metrica} onChange={(e) => setMetrica(e.target.value)}>
              {METRICAS_MAPA.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          }
        >
          <ReactApexChart
            type="heatmap"
            height={300}
            series={mapa}
            options={{
              chart: { toolbar: { show: false } },
              dataLabels: { enabled: false },
              colors: [metrica === 'ocupacoes' ? '#556ee6' : '#34c38f'],
              xaxis: { labels: { style: { fontSize: '10px' } } },
              tooltip: { y: { formatter: (v) => (metrica === 'ocupacoes' ? `${num(v)} ocupações` : moeda(v)) } },
              plotOptions: { heatmap: { radius: 2, shadeIntensity: 0.6 } },
            }}
          />
        </Painel>
      </div>

      <div className="row g-3 mb-3">
        <Painel titulo="Modalidade">
          <DimensaoTabela linhas={dados?.modo} rotulo={(k) => MODO[k] ?? `Modo ${k}`} />
        </Painel>
        <Painel titulo="Turno de entrada">
          <DimensaoTabela linhas={dados?.turno} rotulo={(k) => TURNO[k]} cor="#f1734f" />
        </Painel>
        <Painel titulo="Dia da semana">
          <DimensaoTabela linhas={dados?.dia} rotulo={(k) => DIA[k]} cor="#34c38f" />
        </Painel>
        <Painel titulo="Tipo de condução">
          <DimensaoTabela linhas={dados?.conducao} rotulo={(k) => CONDUCAO[k] ?? `Condução ${k}`} cor="#50a5f1" />
        </Painel>
        <Painel titulo="Forma de pagamento" col="col-12">
          <div className="table-responsive">
            <table className="table table-sm align-middle mb-0 data-table-sm">
              <thead className="table-light">
                <tr><th>Forma</th><th>Ocupações</th><th style={{ minWidth: 200 }}>Valor recebido</th></tr>
              </thead>
              <tbody>
                {(dados?.pagamento || []).map((p) => (
                  <tr key={p.chave}>
                    <td className="fw-medium">{p.chave}</td>
                    <td>{num(p.ocupacoes)}</td>
                    <td>
                      <div className="d-flex align-items-center gap-2">
                        <div className="progress flex-grow-1" style={{ height: 6 }}>
                          <div className="progress-bar bg-success" style={{ width: pct(p.valor, totalPgto) }} />
                        </div>
                        <span className="small text-nowrap">{moeda(p.valor)} · {pct(p.valor, totalPgto)}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Painel>
      </div>
    </div>
  )
}
