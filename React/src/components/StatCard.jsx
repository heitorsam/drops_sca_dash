export default function StatCard({ title, value, icon, color = 'primary' }) {
  return (
    <div className="card mini-stats-wid mb-0 h-100">
      <div className="card-body position-relative">
        <i className={`bx ${icon} stat-card-bg-icon text-${color}`} />
        <p className="text-muted mb-1 stat-card-title">{title}</p>
        <h5 className="mb-0 stat-card-value">{value ?? '—'}</h5>
      </div>
    </div>
  )
}
