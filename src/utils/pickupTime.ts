export const PICKUP_TIME_RANGES = [
  { value: '09:00', label: '09:00 - 11:00' },
  { value: '11:00', label: '11:00 - 13:00' },
  { value: '13:00', label: '13:00 - 15:00' },
  { value: '15:00', label: '15:00 - 17:00' },
  { value: '17:00', label: '17:00 - 19:00' },
]

export function getPickupTimeRange(time?: string) {
  if (!time) return ''
  const normalized = time.slice(0, 5)
  return PICKUP_TIME_RANGES.find(range => range.value === normalized)?.label || time
}

export function formatPickupAt(value?: string) {
  if (!value) return ''
  const [date, time] = value.split('T')
  const [year, month, day] = date.split('-').map(Number)
  if (!year || !month || !day) return value
  const label = new Date(year, month - 1, day).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' })
  return `${label}${time ? ` — ${getPickupTimeRange(time)}` : ''}`
}
