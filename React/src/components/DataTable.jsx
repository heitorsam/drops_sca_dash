import { useMemo, useState } from 'react'

const PAGE_SIZES = [10, 20, 30, 40, 50]

export default function DataTable({ columns, data = [], searchPlaceholder = 'Buscar...', defaultPageSize = 10, hideSearch = false, rowClassName, onRowClick }) {
  const [globalFilter, setGlobalFilter] = useState('')
  const [pageSize, setPageSize] = useState(defaultPageSize)
  const [pageIndex, setPageIndex] = useState(0)

  const filteredData = useMemo(() => {
    if (!globalFilter.trim()) return data
    const term = globalFilter.trim().toLowerCase()
    return data.filter((row) =>
      columns.some((col) => String(row[col.accessor] ?? '').toLowerCase().includes(term))
    )
  }, [data, columns, globalFilter])

  const pageCount = Math.max(1, Math.ceil(filteredData.length / pageSize))
  const safePageIndex = Math.min(pageIndex, pageCount - 1)
  const pageData = filteredData.slice(safePageIndex * pageSize, safePageIndex * pageSize + pageSize)

  const handleSearch = (value) => {
    setGlobalFilter(value)
    setPageIndex(0)
  }

  const handlePageSize = (value) => {
    setPageSize(Number(value))
    setPageIndex(0)
  }

  return (
    <div>
      <div className="row mb-2 align-items-center">
        <div className="col-sm-4 col-md-3">
          <select className="form-select form-select-sm" value={pageSize} onChange={(e) => handlePageSize(e.target.value)}>
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>{size} por página</option>
            ))}
          </select>
        </div>
        {!hideSearch && (
          <div className="col-sm-8 col-md-4 ms-md-auto">
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder={searchPlaceholder}
              value={globalFilter}
              onChange={(e) => handleSearch(e.target.value)}
            />
          </div>
        )}
      </div>

      <div className="table-responsive">
        <table className="table table-nowrap table-hover align-middle mb-0 data-table-sm">
          <thead className="table-light">
            <tr>
              {columns.map((col) => (
                <th key={col.accessor} style={col.width ? { minWidth: col.width } : undefined}>{col.header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageData.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="text-center text-muted py-3">
                  Nenhum registro encontrado.
                </td>
              </tr>
            )}
            {pageData.map((row, i) => (
              <tr
                key={i}
                className={rowClassName ? rowClassName(row) : undefined}
                role={onRowClick ? 'button' : undefined}
                style={onRowClick ? { cursor: 'pointer' } : undefined}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
              >
                {columns.map((col) => (
                  <td key={col.accessor} style={col.width ? { minWidth: col.width } : undefined}>
                    {col.cell ? col.cell(row) : (row[col.accessor] ?? '—')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="d-flex justify-content-between align-items-center mt-2">
        <div className="text-muted small">
          {filteredData.length} registro(s) — página {filteredData.length ? safePageIndex + 1 : 0} de {pageCount}
        </div>
        <div className="d-flex gap-1">
          <button
            className="btn btn-sm btn-outline-secondary"
            disabled={safePageIndex === 0}
            onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
          >
            Anterior
          </button>
          <button
            className="btn btn-sm btn-outline-secondary"
            disabled={safePageIndex >= pageCount - 1}
            onClick={() => setPageIndex((p) => Math.min(pageCount - 1, p + 1))}
          >
            Próxima
          </button>
        </div>
      </div>
    </div>
  )
}
