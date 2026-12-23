import { useMemo } from 'react'
import Flatpickr from 'react-flatpickr'
import { Portuguese } from 'flatpickr/dist/l10n/pt.js'
import 'flatpickr/dist/flatpickr.min.css'

function toIsoDate(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export default function PeriodoFiltro({ value, onChange, label = 'Período', placeholder = 'Selecione o período' }) {
  // Datas como Date: em texto, o flatpickr leria AAAA-MM-DD no formato d/m/Y e mostraria outro dia
  const { dataInicio, dataFim } = value || {}
  const datas = useMemo(
    () => (dataInicio && dataFim ? [new Date(`${dataInicio}T00:00:00`), new Date(`${dataFim}T00:00:00`)] : []),
    [dataInicio, dataFim],
  )

  return (
    <div className="col-md-3">
      <label className="form-label" style={{ fontWeight: 500, fontSize: 13 }}>{label}</label>
      <Flatpickr
        className="form-control"
        options={{ mode: 'range', dateFormat: 'd/m/Y', locale: Portuguese }}
        value={datas}
        onChange={(dates) => {
          if (dates.length === 2) {
            onChange({ dataInicio: toIsoDate(dates[0]), dataFim: toIsoDate(dates[1]) })
          }
        }}
        placeholder={placeholder}
      />
    </div>
  )
}
