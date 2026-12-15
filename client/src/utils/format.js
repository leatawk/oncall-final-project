export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

// Straight-line distance from PostGIS. Never call it driving distance.
export function formatDistance(meters) {
  if (meters === null || meters === undefined) return null
  if (meters < 1000) return `${Math.max(50, Math.round(meters / 50) * 50)} m away`
  return `${(meters / 1000).toFixed(meters < 10000 ? 1 : 0)} km away`
}

export function formatMoney(amount, currency = 'USD') {
  if (currency === 'LBP') return `${Math.round(amount).toLocaleString('en-US')} LBP`
  return `$${Number.isInteger(amount) ? amount : amount.toFixed(2)}`
}

export function formatServicePrice(service) {
  if (!service) return null
  if (service.pricingType === 'quote' || service.basePrice === null) return 'Quotation on request'
  const price = formatMoney(service.basePrice, service.currency)
  return service.pricingType === 'hourly' ? `From ${price} per hour` : `From ${price}`
}

function beirutWeekday() {
  const name = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'Asia/Beirut' }).format(new Date())
  return WEEKDAYS.indexOf(name)
}

export function formatAvailability(availability, availableToday) {
  if (!availability?.length) return 'Availability not set yet'
  const today = beirutWeekday()
  if (availableToday) {
    const slots = availability.filter((a) => a.weekday === today).map((a) => `${a.start}–${a.end}`)
    return `Available today, ${slots.join(', ')}`
  }
  for (let i = 1; i <= 7; i += 1) {
    const day = (today + i) % 7
    if (availability.some((a) => a.weekday === day)) return i === 1 ? 'Next available tomorrow' : `Next available ${WEEKDAYS[day]}`
  }
  return 'Availability not set yet'
}

export function groupAvailability(availability) {
  return WEEKDAYS.map((name, weekday) => ({
    name,
    weekday,
    slots: (availability ?? []).filter((a) => a.weekday === weekday).map((a) => `${a.start}–${a.end}`),
  }))
}

export function initials(name = '') {
  return name
    .replace(/^Sample\s+/i, '')
    .split(/\s+/)
    .filter((w) => /[A-Za-z0-9]/.test(w[0] ?? ''))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')
}

export function formatDate(value, options = { dateStyle: 'medium' }) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Beirut', ...options }).format(new Date(value))
}

export function yearsLabel(n) {
  if (n === null || n === undefined) return null
  return n === 1 ? '1 year of experience' : `${n} years of experience`
}
