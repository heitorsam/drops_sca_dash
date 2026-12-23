import { useEffect, useMemo, useState } from 'react'
import { toast } from 'react-toastify'
import ReactApexChart from 'react-apexcharts'
import StatCard from '../../components/StatCard'
import DataTable from '../../components/DataTable'
import PeriodoFiltro from '../../components/PeriodoFiltro'
import { usePeriodo } from '../../components/usePeriodo'
import TopRankingBarChart from '../../components/TopRankingBarChart'
import { getSuitesDashboard } from '../../api/indicadores'

const moeda = (v) => (v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const num = (v, d = 1) => (v ?? 0).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })
const tempo = (min) => {
  if (min === null || min === undefined) return '—'
  const m = Math.round(min)
  return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`
}

const iso = (d) => d.toISOString().slice(0, 10)
const hoje = new Date()
const PERIODO_PADRAO = { dataInicio: iso(new Date(hoje.getTime() - 29 * 86400000)), dataFim: iso(hoje) }

const GRUPOS = [
  { value: 'T', label: 'Todas as ocupações' },
  { value: 'G', label: 'Grupo (cliente vinculado)' },
  { value: 'N', label: 'Sem grupo (sem cliente)' },
]

const COLUNAS = [
  { header: 'Suíte', accessor: 'suite' },
  { header: 'Classe', accessor: 'classe' },
  { header: 'Ocupações', accessor: 'ocupacoes' },
  { header: 'Média/dia', accessor: 'ocupacoesDia', cell: (r) => num(r.ocupacoesDia) },
  { header: 'Grupo', accessor: 'ocupacoesGrupo' },
  { header: 'Sem grupo', accessor: 'ocupacoesSemGrupo' },
  { header: 'Tempo médio', accessor: 'tempoMedioMin', cell: (r) => tempo(r.tempoMedioMin) },
  { header: 'Itens médios/ocup.', accessor: 'consumoQtdMedio', cell: (r) => num(r.consumoQtdMedio) },
  { header: 'Consumo médio/ocup.', accessor: 'consumoValorMedio', cell: (r) => moeda(r.consumoValorMedio) },
  { header: 'Consumo total', accessor: 'consumoValorTotal', cell: (r) => moeda(r.consumoValorTotal) },
]

function Grafico({ titulo, children }) {
  return (
    <div className="col-md-6 col-xl-3">
      <div className="card h-100">
        <div className="card-body">
          <h5 className="card-title mb-3" style={{ fontSize: 14 }}>{titulo}</h5>
          {children}
        </div>
      </div>
    </div>
  )
}

// Ranking em par: Top 5 piores (esquerda, menor valor primeiro) × Top 5 melhores (direita, maior primeiro)
function RankingPiorMelhor({ lista, campo, titulo, formatter, arredonda = 0, rotulos = ['Top 5 piores', 'Top 5 melhores'] }) {
  const { piores, melhores } = useMemo(() => {
    const validos = lista.filter((l) => l[campo] !== null && l[campo] !== undefined)
    const desc = [...validos].sort((a, b) => b[campo] - a[campo])
    const serie = (arr) => ({ categories: arr.map((l) => `${l.suite} - ${l.classe}`), data: arr.map((l) => +Number(l[campo]).toFixed(arredonda)) })
    return { melhores: serie(desc.slice(0, 5)), piores: serie([...desc].reverse().slice(0, 5)) }
  }, [lista, campo, arredonda])

  const props = { seriesName: titulo, ...(formatter ? { formatter } : {}) }
  return (
    <>
      <Grafico titulo={<><i className="bx bx-trending-down text-danger me-1" />{titulo} · {rotulos[0]}</>}>
        <TopRankingBarChart {...piores} {...props} color="#f46a6a" />
      </Grafico>
      <Grafico titulo={<><i className="bx bx-trending-up text-success me-1" />{titulo} · {rotulos[1]}</>}>
        <TopRankingBarChart {...melhores} {...props} color="#34c38f" />
      </Grafico>
    </>
  )
}

export default function SuitesDashboard() {
  const [periodo, setPeriodo] = usePeriodo(PERIODO_PADRAO)
  const [grupo, setGrupo] = useState('T')
  const [dados, setDados] = useState({ lista: [], resumo: null })
  const [carregando, setCarregando] = useState(false)

  useEffect(() => {
    setCarregando(true)
    getSuitesDashboard({ ...periodo, grupo })
      .then(({ data }) => {
        if (data.codAcao !== 0) throw new Error(data.msgInterna || data.msgExterna)
        setDados({ lista: data.lista, resumo: data.resumo })
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setCarregando(false))
  }, [periodo, grupo])

  const { lista, resumo } = dados
  return (
    <div>
      <div className="d-flex align-items-center justify-content-between mb-3">
        <h4 className="mb-0">Suítes · Dashboard</h4>
        {carregando && <span className="text-muted small">Carregando...</span>}
      </div>

      <div className="card mb-3">
        <div className="card-body row g-2 align-items-end">
          <PeriodoFiltro value={periodo} onChange={setPeriodo} />
          <div className="col-md-3">
            <label className="form-label" style={{ fontWeight: 500, fontSize: 13 }}>Cliente</label>
            <select className="form-select" value={grupo} onChange={(e) => setGrupo(e.target.value)}>
              {GRUPOS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-md-4 col-xl-2"><StatCard title="Ocupações" value={resumo?.ocupacoes ?? 0} icon="bx-bed" /></div>
        <div className="col-md-4 col-xl-2"><StatCard title="Clientes de grupo" value={resumo ? `${resumo.ocupacoesGrupo} (${num(resumo.ocupacoes ? resumo.ocupacoesGrupo / resumo.ocupacoes * 100 : 0)}%)` : 0} icon="bx-group" color="info" /></div>
        <div className="col-md-4 col-xl-2"><StatCard title="Tempo médio" value={tempo(resumo?.tempoMedioMin)} icon="bx-time-five" color="warning" /></div>
        <div className="col-md-4 col-xl-2"><StatCard title="Itens médios/ocup." value={num(resumo?.consumoQtdMedio)} icon="bx-cart" color="success" /></div>
        <div className="col-md-4 col-xl-2"><StatCard title="Consumo médio/ocup." value={moeda(resumo?.consumoValorMedio)} icon="bx-receipt" color="success" /></div>
        <div className="col-md-4 col-xl-2"><StatCard title="Consumo total" value={moeda(resumo?.consumoValorTotal)} icon="bx-money" color="primary" /></div>
      </div>

      <div className="row g-3 mb-3">
        <RankingPiorMelhor lista={lista} campo="ocupacoes" titulo="Ocupações" />
        <RankingPiorMelhor lista={lista} campo="consumoValorMedio" titulo="Consumo médio por ocupação" formatter={moeda} arredonda={2} />
        <RankingPiorMelhor lista={lista} campo="consumoQtdMedio" titulo="Itens por ocupação (média)" formatter={(v) => num(v)} arredonda={1} />
        <RankingPiorMelhor lista={lista} campo="tempoMedioMin" titulo="Tempo médio de permanência" formatter={tempo} arredonda={0}
          rotulos={['Menor permanência', 'Maior permanência']} />
        <Grafico titulo="Ocupações: grupo × sem grupo">
          <ReactApexChart
            type="donut"
            height={300}
            series={[resumo?.ocupacoesGrupo ?? 0, resumo?.ocupacoesSemGrupo ?? 0]}
            options={{ labels: ['Grupo', 'Sem grupo'], colors: ['#50a5f1', '#74788d'], legend: { position: 'bottom' } }}
          />
        </Grafico>
      </div>

      <div className="card">
        <div className="card-body">
          <h5 className="card-title mb-3">Detalhamento por suíte</h5>
          <DataTable columns={COLUNAS} data={lista} defaultPageSize={20} searchPlaceholder="Buscar suíte..." />
        </div>
      </div>
    </div>
  )
}
