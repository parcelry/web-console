const LOCALE = 'en-GB'

const moneyFormatters = new Map<string, Intl.NumberFormat>()

export function formatMoney(cents: number | null | undefined, currency = 'EUR'): string {
  if (cents === null || cents === undefined || Number.isNaN(cents)) return '–'
  let formatter = moneyFormatters.get(currency)
  if (!formatter) {
    try {
      formatter = new Intl.NumberFormat(LOCALE, { style: 'currency', currency })
    } catch {
      formatter = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    }
    moneyFormatters.set(currency, formatter)
  }
  return formatter.format(cents / 100)
}

/** "12.50" / "12,5" / "12" → 1250. Returns null when the input is not a valid amount. */
export function parseMoney(input: string): number | null {
  const cleaned = input.trim().replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null
  return Math.round(parseFloat(cleaned) * 100)
}

const dateTimeFormatter = new Intl.DateTimeFormat(LOCALE, {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
})

const dateFormatter = new Intl.DateTimeFormat(LOCALE, {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

const shortDayFormatter = new Intl.DateTimeFormat(LOCALE, { day: '2-digit', month: 'short', timeZone: 'UTC' })

function toDate(value: string | number | Date | null | undefined): Date | null {
  if (value === null || value === undefined || value === '') return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

/** Timestamps are shown in UTC, same as the APIs return them. */
export function formatDateTime(value: string | number | Date | null | undefined): string {
  const date = toDate(value)
  return date ? `${dateTimeFormatter.format(date)} UTC` : '–'
}

export function formatDate(value: string | number | Date | null | undefined): string {
  const date = toDate(value)
  return date ? dateFormatter.format(date) : '–'
}

export function formatShortDay(value: string | number | Date | null | undefined): string {
  const date = toDate(value)
  return date ? shortDayFormatter.format(date) : ''
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
]

const relativeFormatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

export function formatRelative(value: string | number | Date | null | undefined, now: Date = new Date()): string {
  const date = toDate(value)
  if (!date) return '–'
  const diffSeconds = Math.round((date.getTime() - now.getTime()) / 1000)
  const abs = Math.abs(diffSeconds)
  if (abs < 45) return 'just now'
  for (const [unit, seconds] of UNITS) {
    if (abs >= seconds) return relativeFormatter.format(Math.round(diffSeconds / seconds), unit)
  }
  return relativeFormatter.format(Math.round(diffSeconds / 60), 'minute')
}

const numberFormatter = new Intl.NumberFormat(LOCALE)

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined) return '–'
  return numberFormatter.format(value)
}

export function formatWeight(grams: number | null | undefined): string {
  if (grams === null || grams === undefined) return '–'
  if (grams < 1000) return `${grams} g`
  return `${(grams / 1000).toFixed(grams % 1000 === 0 ? 0 : 2)} kg`
}

/** "ready_for_pickup" → "Ready for pickup" */
export function humanize(value: string | null | undefined): string {
  if (!value) return ''
  const spaced = value.replace(/[_.]+/g, ' ').trim()
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

export function shortId(id: string | null | undefined): string {
  if (!id) return '–'
  return id.length > 8 ? id.slice(0, 8) : id
}

export function formatAddress(address: Record<string, string | null | undefined> | null | undefined): string[] {
  if (!address) return []
  const postalCode = address.postal_code ?? address.postalCode
  const cityLine = [postalCode, address.city].filter(Boolean).join(' ')
  const regionLine = [address.region, address.country].filter(Boolean).join(', ')
  return [address.name, address.company, address.line1, address.line2, cityLine, regionLine].filter(
    (line): line is string => Boolean(line),
  )
}
