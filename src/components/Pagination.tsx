import { formatNumber } from '../utils/format'

interface Props {
  total: number
  limit: number
  offset: number
  onChange: (offset: number) => void
}

export function Pagination({ total, limit, offset, onChange }: Props) {
  if (total <= 0) return null
  const from = Math.min(offset + 1, total)
  const to = Math.min(offset + limit, total)
  const hasPrev = offset > 0
  const hasNext = offset + limit < total
  return (
    <nav className="pagination" aria-label="Pagination">
      <span className="pagination-info">
        {formatNumber(from)}–{formatNumber(to)} of {formatNumber(total)}
      </span>
      <button type="button" className="btn btn-sm" disabled={!hasPrev} onClick={() => onChange(Math.max(0, offset - limit))}>
        Previous
      </button>
      <button type="button" className="btn btn-sm" disabled={!hasNext} onClick={() => onChange(offset + limit)}>
        Next
      </button>
    </nav>
  )
}
