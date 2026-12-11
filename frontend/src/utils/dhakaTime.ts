const DHAKA = 'Asia/Dhaka'

export function formatDhaka(iso: string) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: DHAKA,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(iso))
}

export function todayDhakaDateInput() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: DHAKA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())

  const y = parts.find((p) => p.type === 'year')?.value
  const m = parts.find((p) => p.type === 'month')?.value
  const d = parts.find((p) => p.type === 'day')?.value
  return `${y}-${m}-${d}`
}

/** `YYYY-MM-DDTHH:mm` in Asia/Dhaka for `<input type="datetime-local">`. */
export function nowDhakaDateTimeLocal() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: DHAKA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date())

  const y = parts.find((p) => p.type === 'year')?.value
  const m = parts.find((p) => p.type === 'month')?.value
  const d = parts.find((p) => p.type === 'day')?.value
  let h = parts.find((p) => p.type === 'hour')?.value
  const min = parts.find((p) => p.type === 'minute')?.value
  // Some engines emit "24" for midnight
  if (h === '24') h = '00'
  return `${y}-${m}-${d}T${h}:${min}`
}

/**
 * Interpret a datetime-local string as Asia/Dhaka wall time and return UTC ISO.
 * Returns null if the value is empty/invalid.
 */
export function dhakaDateTimeLocalToIso(local: string): string | null {
  const trimmed = local.trim()
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(trimmed)
  if (!m) return null
  const [, ys, ms, ds, hs, mins] = m
  const y = Number(ys)
  const mo = Number(ms)
  const d = Number(ds)
  const h = Number(hs)
  const mi = Number(mins)
  // Dhaka is UTC+6 with no DST
  const utcMs = Date.UTC(y, mo - 1, d, h - 6, mi, 0)
  if (Number.isNaN(utcMs)) return null
  return new Date(utcMs).toISOString()
}

export function isFutureDhakaDateTimeLocal(local: string): boolean {
  const iso = dhakaDateTimeLocalToIso(local)
  if (!iso) return false
  const nowIso = dhakaDateTimeLocalToIso(nowDhakaDateTimeLocal())
  if (!nowIso) return false
  return new Date(iso).getTime() > new Date(nowIso).getTime()
}

export function money(n: number) {
  return `${n.toLocaleString('en-BD')}\u00a0BDT`
}

/** Receipt format: PPPPssssss (4-digit branch prefix + 6-digit sequence). */
export function formatReceipt(receiptNumber: string) {
  return receiptNumber
}

export function receiptPrefixLabel(prefix: number) {
  return String(prefix).padStart(4, '0')
}
