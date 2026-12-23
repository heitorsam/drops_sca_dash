import { useMemo, useState } from 'react'
import ReactApexChart from 'react-apexcharts'
import PeriodoFiltro from '../../components/PeriodoFiltro'
import { usePeriodo } from '../../components/usePeriodo'
import DataTable from '../../components/DataTable'
import { getPerfilSuites } from '../../api/indicadores'
import { usePerfil, periodoPadrao, moeda, num, pct, tempo, SEGMENTOS, TURNO_CURTO } from './perfilUtil'
import { Cabecalho, Painel } from './PerfilUi'

const TURNOS = [
  { campo: 'manha', turno: 1 }, { campo: 'tarde', turno: 2 }, { campo: 'noite', turno: 3 }, { campo: 'madrugada', turno: 4 },
]

// Segmento e turno com maior participação na suíte
const predominante = (l, itens, rotulo) => {
  const top = itens.reduce((a, b) => ((l[b.campo] ?? 0) > (l[a.campo] ?? 0) ? b : a))
  return `${rotulo(top)} · ${pct(l[top.campo], l.ocupacoes)}`
}

const COLUNAS = [
  { header: 'Suíte', accessor: 'suite' },
  { header: 'Classe', accessor: 'classe' },
  { header: 'Ocupações', accessor: 'ocupacoes', cell: (l) => num(l.ocupacoes) },
  { header: 'Ticket médio', accessor: 'recebidoMedio', cell: (l) => moeda(l.recebidoMedio) },
  { header: 'Consumo médio', accessor: 'consumoMedio', cell: (l) => moeda(l.consumoMedio) },
  { header: 'Permanência', accessor: 'tempoMedioMin', cell: (l) => tempo(l.tempoMedioMin) },
  { header: 'Pernoite', accessor: 'pernoites', cell: (l) => pct(l.pernoites, l.ocupacoes) },
  ...SEGMENTOS.map((s) => ({ header: s.chave, accessor: s.campo, cell: (l) => pct(l[s.campo], l.ocupacoes) })),
  { header: 'Segmento predominante (exceto básico/sem)', accessor: 'segPred', width: 190,
    cell: (l) => predominante(l, SEGMENTOS.slice(0, 3), (s) => s.chave) },
  { header: 'Turno predominante', accessor: 'turnoPred', cell: (l) => predominante(l, TURNOS, (t) => TURNO_CURTO[t.turno]) },
]

export default function PerfilSuites() {
  const [periodo, setPeriodo] = usePeriodo(periodoPadrao())
  const [classe, setClasse] = useState('')
  const { dados, carregando } = usePerfil(getPerfilSuites, periodo)

  const todas = dados?.lista || []
  const classes = [...new Set(todas.map((l) => l.classe))].sort()
  const lista = classe ? todas.filter((l) => l.classe === classe) : todas

  const series = useMemo(() => SEGMENTOS.map((s) => ({
    name: s.chave, data: lista.map((l) => l[s.campo] ?? 0),
  })), [lista])

  return (
    <div>
      <Cabecalho titulo="Perfil · Suítes" subtitulo="Que tipo de visita cada suíte atrai" carregando={carregando}>
        <PeriodoFiltro value={periodo} onChange={setPeriodo} />
        <div className="col-md-3">
          <label className="form-label" style={{ fontWeight: 500, fontSize: 13 }}>Classe</label>
          <select className="form-select" value={classe} onChange={(e) => setClasse(e.target.value)}>
            <option value="">Todas</option>
            {classes.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </Cabecalho>

      <div className="row g-3 mb-3">
        <Painel titulo="Mix de segmentos por suíte (100%)" col="col-12">
          <ReactApexChart
            type="bar"
            height={Math.max(300, lista.length * 26)}
            series={series}
            options={{
              chart: { stacked: true, stackType: '100%', toolbar: { show: false } },
              plotOptions: { bar: { horizontal: true, barHeight: '70%' } },
              colors: SEGMENTOS.map((s) => s.cor),
              xaxis: { categories: lista.map((l) => `${l.suite} - ${l.classe}`) },
              yaxis: { labels: { maxWidth: 240, style: { fontSize: '11px' } } },
              dataLabels: { enabled: true, formatter: (v) => (v >= 6 ? `${Math.round(v)}%` : ''), style: { fontSize: '10px' } },
              legend: { position: 'top' },
              tooltip: { y: { formatter: (v) => `${num(v)} ocupações` } },
              grid: { borderColor: '#f1f1f1' },
            }}
          />
        </Painel>
      </div>

      <div className="card">
        <div className="card-body">
          <h5 className="card-title mb-3" style={{ fontSize: 14 }}>Detalhamento por suíte</h5>
          <DataTable columns={COLUNAS} data={lista} defaultPageSize={50} searchPlaceholder="Buscar suíte..." />
        </div>
      </div>
    </div>
  )
}
