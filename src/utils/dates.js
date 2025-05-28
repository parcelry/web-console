import moment from 'moment'

// Date helpers for the older screens.

export function formatDate(value) {
  if (!value) return '-'
  const m = moment.utc(value)
  return m.isValid() ? m.format('DD MMM YYYY') : '-'
}

export function formatDateTime(value) {
  if (!value) return '-'
  const m = moment.utc(value)
  return m.isValid() ? m.format('DD MMM YYYY HH:mm') : '-'
}

export function fromNow(value) {
  if (!value) return 'never'
  const m = moment.utc(value)
  return m.isValid() ? m.fromNow() : 'never'
}
