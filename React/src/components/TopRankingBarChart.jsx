import ReactApexChart from 'react-apexcharts'

export default function TopRankingBarChart({ categories = [], data = [], seriesName = 'Quantidade', formatter = (v) => `${v}`, color = '#556ee6' }) {
  const series = [{ name: seriesName, data }]

  const options = {
    chart: { toolbar: { show: false } },
    plotOptions: {
      bar: {
        horizontal: true,
        borderRadius: 4,
        borderRadiusApplication: 'end',
        barHeight: '55%',
        dataLabels: { position: 'top' },
      },
    },
    colors: [color],
    dataLabels: {
      enabled: true,
      offsetX: 20,
      formatter,
      style: { fontSize: '11px', colors: ['#495057'] },
    },
    xaxis: { categories, labels: { style: { fontSize: '11px' } } },
    yaxis: { labels: { maxWidth: 220, style: { fontSize: '11px' } } },
    grid: { borderColor: '#f1f1f1' },
    tooltip: { y: { formatter } },
    legend: { show: false },
  }

  return <ReactApexChart options={options} series={series} type="bar" height={Math.max(260, categories.length * 34)} />
}
