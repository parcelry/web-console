import {
  formatAddress,
  formatDate,
  formatDateTime,
  formatMoney,
  formatRelative,
  formatWeight,
  humanize,
  parseMoney,
  shortId,
} from './format'

// Intl output uses non-breaking spaces in places.
const plain = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ')

describe('formatMoney', () => {
  it('formats integer cents in the given currency', () => {
    expect(plain(formatMoney(123456, 'EUR'))).toBe('€1,234.56')
    expect(plain(formatMoney(5, 'GBP'))).toBe('£0.05')
    expect(plain(formatMoney(0, 'EUR'))).toBe('€0.00')
  })

  it('shows a dash for missing amounts', () => {
    expect(formatMoney(null)).toBe('–')
    expect(formatMoney(undefined)).toBe('–')
  })

  it('does not throw on an unknown currency code', () => {
    expect(formatMoney(1000, 'not-a-currency')).toBe('10.00')
  })
})

describe('parseMoney', () => {
  it('converts to cents without float drift', () => {
    expect(parseMoney('12.50')).toBe(1250)
    expect(parseMoney('12,5')).toBe(1250)
    expect(parseMoney(' 7 ')).toBe(700)
    expect(parseMoney('19.99')).toBe(1999)
    expect(parseMoney('0.07')).toBe(7)
  })

  it('rejects invalid input', () => {
    expect(parseMoney('')).toBeNull()
    expect(parseMoney('abc')).toBeNull()
    expect(parseMoney('-1')).toBeNull()
    expect(parseMoney('1.234')).toBeNull()
  })
})

describe('dates', () => {
  it('formats timestamps in UTC', () => {
    expect(plain(formatDateTime('2026-03-04T09:05:00Z'))).toBe('04 Mar 2026, 09:05 UTC')
    expect(plain(formatDate('2026-12-31T23:59:59Z'))).toBe('31 Dec 2026')
  })

  it('shows a dash for missing or invalid dates', () => {
    expect(formatDateTime(null)).toBe('–')
    expect(formatDate('garbage')).toBe('–')
  })

  it('formats relative times', () => {
    const now = new Date('2026-06-10T12:00:00Z')
    expect(formatRelative('2026-06-10T11:59:40Z', now)).toBe('just now')
    expect(formatRelative('2026-06-10T11:30:00Z', now)).toBe('30 minutes ago')
    expect(formatRelative('2026-06-10T09:00:00Z', now)).toBe('3 hours ago')
    expect(formatRelative('2026-06-09T12:00:00Z', now)).toBe('yesterday')
    expect(formatRelative('2026-06-12T12:00:00Z', now)).toBe('in 2 days')
  })
})

describe('misc', () => {
  it('humanizes status codes', () => {
    expect(humanize('ready_for_pickup')).toBe('Ready for pickup')
    expect(humanize('shipment.shipped')).toBe('Shipment shipped')
    expect(humanize('')).toBe('')
    expect(humanize(null)).toBe('')
  })

  it('formats weights', () => {
    expect(formatWeight(250)).toBe('250 g')
    expect(formatWeight(2000)).toBe('2 kg')
    expect(formatWeight(1250)).toBe('1.25 kg')
    expect(formatWeight(null)).toBe('–')
  })

  it('shortens ids', () => {
    expect(shortId('3f2b8c1e-aaaa-bbbb-cccc-000000000000')).toBe('3f2b8c1e')
    expect(shortId(null)).toBe('–')
  })

  it('formats snake_case and camelCase addresses', () => {
    expect(
      formatAddress({ name: 'A. Jansen', company: null, line1: 'Kade 1', line2: null, city: 'Utrecht', region: 'UT', postal_code: '3511 AA', country: 'NL' }),
    ).toEqual(['A. Jansen', 'Kade 1', '3511 AA Utrecht', 'UT, NL'])
    expect(formatAddress({ name: 'B', line1: 'X', city: 'Berlin', postalCode: '10115', country: 'DE' })).toEqual([
      'B',
      'X',
      '10115 Berlin',
      'DE',
    ])
    expect(formatAddress(null)).toEqual([])
  })
})
