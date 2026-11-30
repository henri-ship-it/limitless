/**
 * The rules for choosing a start date, as the database enforces them in
 * `start_programme` (migration 0019). Kept here so the form only offers dates
 * the database will accept.
 */

/** The three hours, UK, the weekly digest can land. One Kit sequence each. */
export const DIGEST_SLOTS = [7, 12, 18] as const

/** Days after buying before a printed journal is expected to have arrived. */
export const JOURNAL_DAYS = 4

/** How far ahead a start can be set. */
export const MAX_DAYS_AHEAD = 14

export function slotLabel(hour: number): string {
  if (hour === 12) return 'noon'
  if (hour === 0) return 'midnight'
  return hour < 12 ? `${hour}am` : `${hour - 12}pm`
}

export function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

function offsetAt(date: Date, timeZone: string): number {
  const utc = new Date(date.toLocaleString('en-US', { timeZone: 'UTC' }))
  const there = new Date(date.toLocaleString('en-US', { timeZone }))
  return there.getTime() - utc.getTime()
}

/** The moment it is `hour`:00 on `iso` in `timeZone`. */
export function zonedInstant(iso: string, hour: number, timeZone: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  const guess = new Date(Date.UTC(y, m - 1, d, hour))
  const first = new Date(guess.getTime() - offsetAt(guess, timeZone))
  return new Date(guess.getTime() - offsetAt(first, timeZone))
}

/** Today where the member is, as YYYY-MM-DD. */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  return now.toLocaleDateString('en-CA', { timeZone })
}

/**
 * Whether a start date and hour can still be booked. Kit queues the first
 * digest a day ahead, so the first send has to be at least a day away (plus a
 * few minutes' grace for the queue). Mirrors start_programme (migration 0019).
 */
export function slotAvailable(iso: string, hour: number, timeZone: string, now: Date = new Date()): boolean {
  return zonedInstant(iso, hour, timeZone).getTime() - 24 * 60 * 60 * 1000 >= now.getTime() + 10 * 60 * 1000
}

export function validTimeZone(timeZone: string | null | undefined): timeZone is string {
  if (!timeZone) return false
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone })
    return true
  } catch {
    return false
  }
}

/** "London", "New York", from an IANA zone. */
export function placeName(timeZone: string): string {
  return (timeZone.split('/').pop() ?? timeZone).replace(/_/g, ' ')
}
