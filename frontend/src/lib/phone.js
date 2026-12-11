// Drivers sign in with their phone number. Supabase Auth signs in by email, so
// each driver's number maps to a private address <number>@drivers.local.
// Numbers are normalised to local Ghanaian format (0XXXXXXXXX), so
// "024 123 4567", "0241234567" and "+233 24 123 4567" are the same driver.

export const DRIVER_DOMAIN = 'drivers.local'

export function normalizePhone(input) {
  let d = String(input || '').replace(/\D/g, '')
  if (d.startsWith('00')) d = d.slice(2)
  if (d.startsWith('233') && d.length === 12) d = '0' + d.slice(3)
  if (d.length === 9 && !d.startsWith('0')) d = '0' + d
  return d
}

export function isPhoneLike(input) {
  const s = String(input || '').trim()
  return !s.includes('@') && /^[+\d][\d\s()-]{6,}$/.test(s)
}

export function driverEmail(phone) {
  const n = normalizePhone(phone)
  return n ? `${n}@${DRIVER_DOMAIN}` : ''
}

export function isDriverEmail(email) {
  return String(email || '').endsWith(`@${DRIVER_DOMAIN}`)
}

// For display: 0241234567 -> 024 123 4567
export function formatPhone(phone) {
  const n = normalizePhone(phone)
  return n.length === 10 ? `${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}` : n || String(phone || '')
}
