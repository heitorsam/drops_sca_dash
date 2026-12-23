import { useEffect, useMemo, useState } from 'react'
import ReactApexChart from 'react-apexcharts'
import { getPerfilVisitasPrevisao } from '../../api/indicadores'
import { num } from './perfilUtil'
import { Painel } from './PerfilUi'

const COR = '#556ee6'
const INTERVALO_MS = 10000

// 'AAAA-MM-DD' é lido como UTC; formatar em UTC evita trocar o dia pelo fuso
const dataUtc = (v, opcoes) => new Date(v).toLocaleDateString('pt-BR', { timeZone: 'UTC', ...opcoes })
const COMPLETA = { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }

function Legenda({ estilo, children }) {
  return (
    <span className="d-inline-flex align-items-center gap-2">
      <span style={{ width: 20, ...estilo }} />{children}
    </span>
  )
}

// Ano corrente (real) + próximos 30 dias (SARIMAX). Não segue o filtro de período da página.
export default function VisitasPorDia() {
  const [dados, setDados] = useState(null)
  const [erro, setErro] = useState('')

  // Enquanto a previsão é calculada no servidor, consulta de novo até ficar pronta
  useEffect(() => {
    let vivo = true
    let timer
    const buscar = () => getPerfilVisitasPrevisao()
      .then(({ data: d }) => {
        if (!vivo) return
        if (d.codAcao !== 0) throw new Error(d.msgExterna)
        setDados(d)
        setErro('')
        if (d.calculando) timer = setTimeout(buscar, INTERVALO_MS)
      })
      .catch((e) => { if (vivo) setErro(e.message) })
    buscar()
    return () => { vivo = false; clearTimeout(timer) }
  }, [])

  // porX: conteúdo da dica de cada dia, localizado pela data (as séries têm tamanhos diferentes)
  const { porX, series } = useMemo(() => {
    const real = (dados?.real || []).map((d) => ({ ...d, x: Date.parse(d.data) }))
    const prev = (dados?.previsao || []).map((d) => ({ ...d, x: Date.parse(d.data) }))
    const s = [{ name: 'Real', type: 'line', data: real.map((d) => ({ x: d.x, y: d.ocupacoes })) }]
    if (prev.length) {
      s.unshift({ name: 'Faixa de 80%', type: 'rangeArea', data: prev.map((d) => ({ x: d.x, y: [d.min, d.max] })) })
      s.push({ name: 'Previsão', type: 'line', data: prev.map((d) => ({ x: d.x, y: d.valor })) })
    }
    return { porX: new Map([...real, ...prev].map((d) => [d.x, d])), series: s }
  }, [dados])

  const temPrevisao = series.length > 1
  const av = dados?.avaliacao

  return (
    <Painel
      col="col-12"
      titulo={`Visitas por dia · ${dados?.ano ?? 'ano atual'} e próximos 30 dias`}
      acao={dados?.calculando && <span className="text-muted small">Calculando previsão (cerca de 1 min)...</span>}
    >
      {temPrevisao && (
        <div className="d-flex gap-3 small text-muted">
          <Legenda estilo={{ borderTop: `2px solid ${COR}` }}>Real</Legenda>
          <Legenda estilo={{ borderTop: `2px dashed ${COR}` }}>Previsão</Legenda>
          <Legenda estilo={{ height: 12, background: COR, opacity: 0.18 }}>Faixa provável (80%)</Legenda>
        </div>
      )}
      <ReactApexChart
        key={temPrevisao ? 'previsao' : 'real'}
        type={temPrevisao ? 'rangeArea' : 'line'}
        height={320}
        series={series}
        options={{
          chart: { toolbar: { show: false }, zoom: { enabled: false }, animations: { enabled: false } },
          colors: temPrevisao ? [COR, COR, COR] : [COR],
          dataLabels: { enabled: false },
          stroke: { curve: 'straight', width: temPrevisao ? [0, 2, 2] : 2, dashArray: temPrevisao ? [0, 0, 5] : 0 },
          fill: { type: 'solid', opacity: temPrevisao ? [0.18, 1, 1] : 1 },
          markers: { size: 0, hover: { size: 5 } },
          grid: { borderColor: '#eff2f7' },
          legend: { show: false },
          xaxis: {
            type: 'datetime',
            tooltip: { enabled: false },
            labels: { formatter: (_, ts) => dataUtc(ts, { day: '2-digit', month: '2-digit' }) },
          },
          yaxis: { min: 0, forceNiceScale: true, labels: { formatter: (v) => num(v) } },
          tooltip: {
            shared: true,
            intersect: false,
            custom: ({ seriesIndex, dataPointIndex, w }) => {
              const d = porX.get(w.globals.seriesX[seriesIndex]?.[dataPointIndex])
              if (!d) return ''
              const texto = d.ocupacoes !== undefined
                ? `<b>${num(d.ocupacoes)}</b> visitas`
                : `<b>${num(d.valor)}</b> visitas previstas<br><span class="text-muted">entre ${num(d.min)} e ${num(d.max)}</span>`
              return `<div class="p-2 small"><div class="text-muted">${dataUtc(d.x, COMPLETA)}</div>${texto}</div>`
            },
          },
          noData: { text: erro || (dados ? 'Sem visitas no ano' : 'Carregando...') },
        }}
      />
      {dados?.aviso && <div className="small text-warning-emphasis"><i className="bx bx-error" /> {dados.aviso}</div>}
      {temPrevisao && (
        <div className="small text-muted">
          Previsão SARIMAX com dados até {dataUtc(dados.treino.fim)}. Testada em {av.diasAvaliados} dias já passados: erro médio de{' '}
          {num(av.erroPct, 1)}% por dia (repetir a semana anterior erraria {num(av.erroSemanaAnteriorPct, 1)}%).
          Este gráfico não segue o filtro de período.
        </div>
      )}
    </Painel>
  )
}
