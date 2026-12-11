/** Store-wide date/time format used by the admin navbar and printable documents. */
export function formatStoreDateTime(value: Date | string | number, fallback = '—') {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return fallback

  const day = String(date.getDate()).padStart(2, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const year = date.getFullYear()
  const weekday = date.toLocaleDateString('ar-PS', { weekday: 'long' })
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })
  return `${day}/${month}/${year} ${weekday} ${time}`
}
