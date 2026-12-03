/** Opening status in the pharmacy's local time (WIB), whatever the visitor's time zone. */

export type DayHours = { open: string; close: string } | null
export type OpenStatus = { state: 'unknown' } | { state: 'open'; closesAt: string } | { state: 'closed'; nextOpening: string | null }

const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const WEEKDAY: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }
const clock = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jakarta', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

const dotted = (hm: string) => hm.replace(':', '.')

function wib(now: Date): { day: number; hm: string } {
  const parts = Object.fromEntries(clock.formatToParts(now).map((p) => [p.type, p.value]))
  return { day: WEEKDAY[parts.weekday], hm: `${parts.hour}:${parts.minute}` }
}

/**
 * Unconfirmed hours are placeholders and are never shown as a fact: the status is 'unknown'.
 * `nextOpening` reads "hari ini pukul 08.00", "besok pukul 08.00" or "Senin pukul 08.00".
 */
export function openStatus(hours: DayHours[], confirmed: boolean, now: Date): OpenStatus {
  if (!confirmed) return { state: 'unknown' }
  const { day, hm } = wib(now)

  const today = hours[day]
  if (today && hm >= today.open && hm < today.close) return { state: 'open', closesAt: dotted(today.close) }

  for (let i = 0; i < 7; i++) {
    const d = (day + i) % 7
    const h = hours[d]
    if (!h || (i === 0 && hm >= h.open)) continue
    const when = i === 0 ? 'hari ini' : i === 1 ? 'besok' : DAYS[d]
    return { state: 'closed', nextOpening: `${when} pukul ${dotted(h.open)}` }
  }
  return { state: 'closed', nextOpening: null }
}
