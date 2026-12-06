/**
 * Reading what entry 99 and entry 100 hold.
 *
 * Kept out of the components so the admin side can read a member's year
 * without pulling a client component onto the server, and so the two shapes
 * entry 99 has been saved in are understood in one place rather than two.
 */

export const DAYS = 7
export const WEEKS = 52
export const SPAN = WEEKS * DAYS

export type Track = 'work' | 'wellbeing'
export type Kind = '1' | '2'
export type Season = { row: Track; start: number; end: number; kind: Kind; label: string }

export const KIND_NAME: Record<Kind, string> = { '1': 'Push', '2': 'Recharge' }

/** The Monday on or before a date, as YYYY-MM-DD. */
export function mondayOf(date: Date): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}

export function dayDate(from: string, day: number): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) return null
  const d = new Date(`${from}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return null
  d.setUTCDate(d.getUTCDate() + day)
  return d
}

export const shortDate = (d: Date) =>
  `${d.getUTCDate()} ${d.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' })}`

/**
 * What was saved, whichever shape it is in.
 *
 * The first version of this page shaded single days and stored a character
 * per day. Those are read back as seasons here, one per unbroken run, so a
 * year already filled in survives the change to drawing them.
 */
export function readYear(value: string[] | undefined): { from: string; seasons: Season[] } {
  const [from = '', second = '', third = ''] = value ?? []

  if (/^[012]+$/.test(second) && second.length > 8) {
    const seasons: Season[] = []
    for (const [row, line] of [
      ['work', second],
      ['wellbeing', third],
    ] as const) {
      let at = 0
      while (at < line.length) {
        const mark = line[at]
        if (mark !== '1' && mark !== '2') {
          at += 1
          continue
        }
        let end = at
        while (end + 1 < line.length && line[end + 1] === mark) end += 1
        seasons.push({ row, start: at, end, kind: mark, label: '' })
        at = end + 1
      }
    }
    return { from, seasons }
  }

  try {
    const held = JSON.parse(second || '[]') as Season[]
    if (!Array.isArray(held)) return { from, seasons: [] }
    return {
      from,
      seasons: held.filter(
        (s) =>
          s &&
          (s.row === 'work' || s.row === 'wellbeing') &&
          (s.kind === '1' || s.kind === '2') &&
          Number.isInteger(s.start) &&
          Number.isInteger(s.end) &&
          s.start >= 0 &&
          s.end < SPAN &&
          s.end >= s.start,
      ),
    }
  } catch {
    return { from, seasons: [] }
  }
}

/** One season, in a line somebody can read. */
export function describeSeason(season: Season, from: string): string {
  const weeks = `weeks ${Math.floor(season.start / DAYS) + 1} to ${Math.floor(season.end / DAYS) + 1}`
  const opens = dayDate(from, season.start)
  const closes = dayDate(from, season.end)
  const when = opens && closes ? `, ${shortDate(opens)} to ${shortDate(closes)}` : ''
  const named = season.label ? `: ${season.label}` : ''
  return `${KIND_NAME[season.kind]}, ${weeks}${when}${named}`
}

/** The month grid: the first of the month, then a line per cell. */
export function readMonth(value: string[] | undefined): { from: string; notes: string[] } {
  const [from = '', ...rest] = value ?? []
  return { from, notes: rest }
}

export function monthFacts(from: string) {
  if (!/^\d{4}-\d{2}-01$/.test(from)) return null
  const [year, month] = from.split('-').map(Number)
  const first = new Date(Date.UTC(year, month - 1, 1))
  if (Number.isNaN(first.getTime())) return null
  return {
    name: first.toLocaleString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
    /* Monday is nought, so the grid starts where the printed one does. */
    offset: (first.getUTCDay() + 6) % 7,
    length: new Date(Date.UTC(year, month, 0)).getUTCDate(),
  }
}

export const firstOfMonth = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`
