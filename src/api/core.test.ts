import { normalizeSummary } from './core'

describe('normalizeSummary', () => {
  it('reads counts by status and orders per day', () => {
    const summary = normalizeSummary({
      counts_by_status: { pending: 1, confirmed: 4, delivered: 20 },
      orders_per_day: [
        { date: '2026-11-02', count: 3 },
        { date: '2026-11-01', count: 5 },
      ],
    })
    expect(summary.byStatus).toEqual({ pending: 1, confirmed: 4, delivered: 20 })
    expect(summary.total).toBe(25)
    expect(summary.perDay.map((d) => d.date)).toEqual(['2026-11-01', '2026-11-02'])
  })

  it('accepts a list of {status,count} rows and day timestamps', () => {
    const summary = normalizeSummary({
      by_status: [
        { status: 'shipped', count: 2 },
        { status: 'cancelled', count: 1 },
      ],
      per_day: [{ day: '2026-11-03T00:00:00Z', orders: 7 }],
      total_orders: 40,
    })
    expect(summary.byStatus).toEqual({ shipped: 2, cancelled: 1 })
    expect(summary.total).toBe(40)
    expect(summary.perDay).toEqual([{ date: '2026-11-03', count: 7 }])
  })

  it('survives an empty response', () => {
    expect(normalizeSummary(null)).toEqual({ byStatus: {}, perDay: [], total: 0 })
  })
})
