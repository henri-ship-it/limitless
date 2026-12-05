'use client'

import { useEffect, useRef, useState } from 'react'

/**
 * The year, a day at a time, for pushing and for recharging.
 *
 * The printed page is fifty two weeks of seven boxes, work on one row and
 * wellbeing on the next, and the instruction is to shade them in. On the
 * platform it was a picture of that page: a member could read the grid and do
 * nothing with it, which is the one thing the entry asks for.
 *
 * Two colours rather than one, because the instruction names two things to
 * find, when to push forward and when to recharge, and a single shade cannot
 * tell them apart. Painted by dragging, the way the schedule is blocked out,
 * since nobody wants to click three hundred and sixty four boxes.
 *
 * Saved as three strings so it travels through the same field as every other
 * answer: the Monday it starts from, then one character per day for each row.
 */

export const WEEKS = 52
const DAYS = 7
const SPAN = WEEKS * DAYS
/** Four weeks to a band, as the book sets it. */
const BAND = 4
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

type Mark = '0' | '1' | '2'

const TOOLS = [
  { mark: '1' as Mark, label: 'Push', hint: 'Weeks you expect to be going hard' },
  { mark: '2' as Mark, label: 'Recharge', hint: 'Weeks you are deliberately backing off' },
  { mark: '0' as Mark, label: 'Clear', hint: 'Take it back out' },
]

const FILL: Record<Mark, string> = {
  '0': 'var(--color-surface)',
  '1': 'var(--color-ink)',
  '2': 'var(--color-accent)',
}

const blank = () => '0'.repeat(SPAN)

/** The Monday on or before a date, as YYYY-MM-DD. */
export function mondayOf(date: Date): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const back = (d.getUTCDay() + 6) % 7
  d.setUTCDate(d.getUTCDate() - back)
  return d.toISOString().slice(0, 10)
}

/** The day a given week of the grid begins. */
function weekStart(from: string, week: number): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) return null
  const d = new Date(`${from}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return null
  d.setUTCDate(d.getUTCDate() + week * DAYS)
  return d
}

function shortDate(d: Date): string {
  return `${d.getUTCDate()} ${d.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' })}`
}

type Value = { from: string; work: string; wellbeing: string }

function read(value: string[] | undefined): Value {
  const [from = '', work = '', wellbeing = ''] = value ?? []
  const fit = (s: string) => (s.length === SPAN ? s : (s + blank()).slice(0, SPAN))
  return { from, work: fit(work), wellbeing: fit(wellbeing) }
}

export function YearGrid({
  value,
  onChange,
}: {
  value: string[] | undefined
  onChange: (next: string[]) => void
}) {
  const held = read(value)
  const [tool, setTool] = useState<Mark>('1')
  const painting = useRef(false)

  /*
   * What has been painted so far this drag.
   *
   * A drag fires several times before React has re-rendered, and each of
   * those calls was building its new row from the row as it stood at the last
   * render. So every cell in a fast sweep overwrote the one before it and
   * only the last survived: slow drags looked fine and quick ones dropped
   * most of what they crossed. Each paint now builds on the one before.
   */
  const live = useRef(held)
  useEffect(() => {
    live.current = read(value)
  }, [value])

  /*
   * The dates are worked out in the browser, after hydration, so the server
   * and the first paint agree. Until then the bands show their week numbers,
   * which is what the printed page shows anyway.
   */
  const [today, setToday] = useState<string | null>(null)
  useEffect(() => setToday(mondayOf(new Date())), [])

  useEffect(() => {
    const stop = () => {
      painting.current = false
    }
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
    return () => {
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
    }
  }, [])

  const from = held.from || today || ''

  function paint(row: 'work' | 'wellbeing', index: number) {
    const current = live.current
    if (current[row][index] === tool) return
    const painted = `${current[row].slice(0, index)}${tool}${current[row].slice(index + 1)}`
    /* The anchor is set by the first mark, so the year runs from the week they
       filled it in rather than drifting every time the page is opened. */
    const anchor = current.from || today || mondayOf(new Date())
    const next = {
      from: anchor,
      work: row === 'work' ? painted : current.work,
      wellbeing: row === 'wellbeing' ? painted : current.wellbeing,
    }
    live.current = next
    onChange([next.from, next.work, next.wellbeing])
  }

  const bands = Array.from({ length: WEEKS / BAND }, (_, i) => i)

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {TOOLS.map((t) => (
          <button
            key={t.mark}
            type="button"
            onClick={() => setTool(t.mark)}
            aria-pressed={tool === t.mark}
            title={t.hint}
            className={`label flex items-center gap-2 border px-3 py-2 transition-colors ${
              tool === t.mark ? 'border-ink bg-ink !text-white' : 'border-line bg-surface hover:border-line-strong'
            }`}
          >
            <span
              aria-hidden
              className="inline-block h-3 w-3 border border-line"
              style={{ background: FILL[t.mark] }}
            />
            {t.label}
          </button>
        ))}
      </div>

      <p className="mb-4 text-[0.8125rem] leading-relaxed text-ink-56">
        Drag across the boxes to fill them in. The top row of each band is work, the one under it
        is wellbeing.
      </p>

      <div className="space-y-3 overflow-x-auto">
        {bands.map((band) => {
          const first = band * BAND
          return (
            <div key={band} className="min-w-[32rem]">
              <div className="flex">
                <span className="label w-20 shrink-0 !text-ink-40">Week</span>
                {Array.from({ length: BAND }, (_, i) => {
                  const week = first + i
                  const start = from ? weekStart(from, week) : null
                  return (
                    <span
                      key={week}
                      className="label flex-1 border-l border-line px-1 text-center !text-ink-40"
                    >
                      {week + 1}
                      {start ? <span className="ml-2 !text-ink-24">· {shortDate(start)}</span> : null}
                    </span>
                  )
                })}
              </div>

              {(['work', 'wellbeing'] as const).map((row) => (
                <div key={row} className="flex items-stretch">
                  <span className="label w-20 shrink-0 self-center">
                    {row === 'work' ? 'Work' : 'Wellbeing'}
                  </span>
                  <div className="flex flex-1">
                    {Array.from({ length: BAND * DAYS }, (_, i) => {
                      const index = first * DAYS + i
                      const mark = held[row][index] as Mark
                      const week = Math.floor(index / DAYS)
                      const day = index % DAYS
                      return (
                        <button
                          key={index}
                          type="button"
                          aria-pressed={mark !== '0'}
                          aria-label={`${row === 'work' ? 'Work' : 'Wellbeing'}, week ${week + 1}, ${DAY_NAMES[day]}`}
                          onPointerDown={(e) => {
                            e.preventDefault()
                            painting.current = true
                            paint(row, index)
                          }}
                          onPointerEnter={() => {
                            if (painting.current) paint(row, index)
                          }}
                          className={`h-6 flex-1 border-t border-r border-b border-line first:border-l ${
                            day === DAYS - 1 ? 'border-r-line-strong' : ''
                          }`}
                          style={{ background: FILL[mark] }}
                        />
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}
