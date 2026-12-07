'use client'

import { useEffect, useRef, useState } from 'react'

import {
  DAYS,
  SPAN,
  WEEKS,
  dayDate,
  mondayOf,
  readYear,
  shortDate,
  type Kind,
  type Season,
  type Track,
} from '@/lib/year'

/**
 * The year, as seasons drawn across it.
 *
 * The printed page is fifty two weeks of boxes, work on one row and wellbeing
 * on the next, and the instruction is to shade them in. Shading them one box
 * at a time says nothing about where one stretch ends and the next begins, so
 * a season is drawn the way an hour is blocked out on the schedule: press and
 * drag, and what you get is one thing with a name on it.
 *
 * **Drawn by the week, not the day.** The book prints seven boxes a week and
 * the first version here honoured that, which put four and twenty day targets
 * across a phone at sixteen pixels each: unusable, and precision nobody wants
 * anyway, since shading three days of week twelve next year means nothing.
 * The week is the unit a year is planned in. The seven divisions are still
 * drawn inside each week, because that is the page, and a season already
 * saved against particular days still displays against them.
 *
 * **It works with a finger.** Vertical movement belongs to the page and
 * horizontal movement to the grid, which is what `pan-y` says, so a drag
 * across the weeks draws and a drag down the screen scrolls and gives this up
 * through a pointercancel. The first version refused to draw on touch at all
 * and left a phone tapping single days.
 */

/** Four weeks to a band, as the book sets it. */
const BAND = 4
const BANDS = WEEKS / BAND
const PER_BAND = BAND * DAYS

type Tool = Kind | 'clear'

const TOOLS: { tool: Tool; label: string; hint: string }[] = [
  { tool: '1', label: 'Push', hint: 'A stretch you expect to be going hard' },
  { tool: '2', label: 'Recharge', hint: 'A stretch you are deliberately backing off' },
  { tool: 'clear', label: 'Clear', hint: 'Drag over anything you want to take back out' },
]

const FILL: Record<Kind, { bar: string; chip: string }> = {
  '1': { bar: 'border-ink bg-ink', chip: 'var(--color-ink)' },
  '2': { bar: 'border-accent-ink bg-accent', chip: 'var(--color-accent)' },
}

const weekStart = (from: string, week: number) => dayDate(from, week * DAYS)

export function YearGrid({
  value,
  onChange,
}: {
  value: string[] | undefined
  onChange: (next: string[]) => void
}) {
  const held = readYear(value)
  const [tool, setTool] = useState<Tool>('1')
  const [draft, setDraft] = useState<{ row: Track; start: number; end: number } | null>(null)
  const [focusOn, setFocusOn] = useState<string | null>(null)
  const justDrawn = useRef<HTMLInputElement | null>(null)

  /* The rows on screen, so a drag can be read against whichever it is over. */
  const rows = useRef(new Map<string, HTMLDivElement>())

  const [today, setToday] = useState<string | null>(null)
  useEffect(() => setToday(mondayOf(new Date())), [])

  useEffect(() => {
    if (focusOn === null) return
    justDrawn.current?.focus()
    justDrawn.current = null
    setFocusOn(null)
  }, [focusOn])

  const from = held.from || today || ''
  const sorted = [...held.seasons].sort((a, b) => a.start - b.start)
  const of = (row: Track) => sorted.filter((s) => s.row === row)

  function save(next: Season[]) {
    onChange([held.from || today || mondayOf(new Date()), JSON.stringify(next)])
  }

  /** The week under the pointer, read against whichever band row it is over. */
  function weekAt(row: Track, clientX: number, clientY: number): number {
    let best: { band: number; box: DOMRect } | null = null
    for (let band = 0; band < BANDS; band += 1) {
      const el = rows.current.get(`${row}:${band}`)
      if (!el) continue
      const box = el.getBoundingClientRect()
      if (clientY >= box.top && clientY <= box.bottom) {
        best = { band, box }
        break
      }
      if (!best || Math.abs(clientY - box.top) < Math.abs(clientY - best.box.top)) {
        best = { band, box }
      }
    }
    if (!best) return 0
    const across = (clientX - best.box.left) / Math.max(1, best.box.width)
    const within = Math.min(BAND - 1, Math.max(0, Math.floor(across * BAND)))
    return Math.min(WEEKS - 1, best.band * BAND + within)
  }

  const covered = (row: Track, day: number) => of(row).some((s) => day >= s.start && day <= s.end)

  /** A season cannot run into the next one along its own row. */
  function ceilingFor(row: Track, start: number, ignore?: Season): number {
    const next = of(row).find((s) => s !== ignore && s.start > start)
    return next ? next.start - 1 : SPAN - 1
  }

  /** Take a stretch of weeks back out, trimming or splitting whatever it meets. */
  function clearWeeks(row: Track, fromDay: number, toDay: number) {
    const next: Season[] = []
    for (const s of held.seasons) {
      if (s.row !== row || s.end < fromDay || s.start > toDay) {
        next.push(s)
        continue
      }
      if (s.start < fromDay) next.push({ ...s, end: fromDay - 1 })
      if (s.end > toDay) {
        next.push({ ...s, start: toDay + 1, label: s.start < fromDay ? '' : s.label })
      }
    }
    save(next)
  }

  function startDraw(event: React.PointerEvent, row: Track) {
    if (event.button !== 0) return
    const startWeek = weekAt(row, event.clientX, event.clientY)
    const startDay = startWeek * DAYS

    /* Drawing cannot begin inside something already there. Clearing must. */
    if (tool !== 'clear' && covered(row, startDay)) return

    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      /* Capture is a convenience. The window listeners below do the work. */
    }

    const ceiling = tool === 'clear' ? SPAN - 1 : ceilingFor(row, startDay)
    setDraft({ row, start: startDay, end: startDay + DAYS - 1 })

    const done = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', abandon)
    }
    const abandon = () => {
      done()
      setDraft(null)
    }
    const reach = (e: PointerEvent) => {
      const week = weekAt(row, e.clientX, e.clientY)
      const first = Math.min(week, startWeek)
      const last = Math.max(week, startWeek)
      return {
        start: Math.max(0, first * DAYS),
        end: Math.min(ceiling, last * DAYS + DAYS - 1),
      }
    }
    const move = (e: PointerEvent) => setDraft({ row, ...reach(e) })
    const up = (e: PointerEvent) => {
      done()
      setDraft(null)
      const { start, end } = reach(e)
      if (end < start) return
      if (tool === 'clear') {
        clearWeeks(row, start, end)
        return
      }
      save([...held.seasons, { row, start, end, kind: tool, label: '' }])
      /* Only a mouse gets the cursor put in the new season. On a phone that
         opens the keyboard over the grid they were just drawing on. */
      if (e.pointerType !== 'touch') setFocusOn(`${row}:${start}`)
    }

    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', abandon)
  }

  function startResize(event: React.PointerEvent, season: Season) {
    event.preventDefault()
    event.stopPropagation()
    const ceiling = ceilingFor(season.row, season.start, season)
    const move = (e: PointerEvent) => {
      const week = weekAt(season.row, e.clientX, e.clientY)
      const end = Math.min(ceiling, Math.max(season.start, week * DAYS + DAYS - 1))
      save(held.seasons.map((s) => (s === season ? { ...s, end } : s)))
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  const patch = (season: Season, change: Partial<Season>) =>
    save(held.seasons.map((s) => (s === season ? { ...s, ...change } : s)))
  const remove = (season: Season) => save(held.seasons.filter((s) => s !== season))

  const spanOf = (s: { start: number; end: number }) =>
    `week ${Math.floor(s.start / DAYS) + 1} to ${Math.floor(s.end / DAYS) + 1}`

  return (
    <div className="select-none">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {TOOLS.map((t) => (
          <button
            key={t.tool}
            type="button"
            onClick={() => setTool(t.tool)}
            aria-pressed={tool === t.tool}
            title={t.hint}
            className={`label flex min-h-11 items-center gap-2 border px-4 transition-colors ${
              tool === t.tool
                ? 'border-ink bg-ink !text-white'
                : 'border-line bg-surface hover:border-line-strong'
            }`}
          >
            <span
              aria-hidden
              className="inline-block h-3.5 w-3.5 border border-line"
              style={{
                background: t.tool === 'clear' ? 'var(--color-surface)' : FILL[t.tool as Kind].chip,
              }}
            />
            {t.label}
          </button>
        ))}
      </div>

      <p className="mb-5 text-[0.8125rem] leading-relaxed text-ink-56">
        Press and drag across the weeks to draw a stretch, then name it. Drag its right edge to
        make it longer or shorter, and Clear to take any of it back out. A stretch can run past the
        end of a row.
      </p>

      <div className="space-y-5">
        {Array.from({ length: BANDS }, (_, band) => {
          const first = band * PER_BAND
          return (
            <div key={band}>
              <div className="flex">
                <span className="label w-16 shrink-0 !text-ink-40 sm:w-24">Week</span>
                {Array.from({ length: BAND }, (_, i) => {
                  const week = band * BAND + i
                  const start = from ? weekStart(from, week) : null
                  return (
                    <span
                      key={week}
                      className="label flex-1 border-l border-line px-1 text-center !text-ink-40"
                    >
                      {week + 1}
                      {start ? (
                        <span className="ml-1 block !text-ink-24 sm:ml-2 sm:inline">
                          {shortDate(start)}
                        </span>
                      ) : null}
                    </span>
                  )
                })}
              </div>

              {(['work', 'wellbeing'] as const).map((row) => {
                const here = of(row).filter((s) => s.end >= first && s.start < first + PER_BAND)
                const ghost =
                  draft && draft.row === row && draft.end >= first && draft.start < first + PER_BAND
                    ? draft
                    : null
                return (
                  <div key={row} className="flex items-stretch">
                    <span className="label w-16 shrink-0 self-center sm:w-24">
                      {row === 'work' ? 'Work' : 'Wellbeing'}
                    </span>
                    <div
                      ref={(el) => {
                        if (el) rows.current.set(`${row}:${band}`, el)
                        else rows.current.delete(`${row}:${band}`)
                      }}
                      onPointerDown={(e) => startDraw(e, row)}
                      /* Down the page is the page's; across is the grid's. */
                      style={{ touchAction: 'pan-y' }}
                      className="relative flex h-11 flex-1 cursor-crosshair sm:h-9"
                    >
                      {Array.from({ length: BAND }, (_, w) => (
                        <span
                          key={w}
                          aria-hidden
                          className="flex flex-1 border-t border-r border-b border-line first:border-l"
                        >
                          {Array.from({ length: DAYS }, (_, d) => (
                            <span
                              key={d}
                              className={`flex-1 ${d ? 'border-l border-line/40' : ''}`}
                            />
                          ))}
                        </span>
                      ))}

                      {ghost ? (
                        <div
                          aria-hidden
                          className={`pointer-events-none absolute top-[3px] bottom-[3px] border-2 border-dashed ${
                            tool === 'clear' ? 'border-ink-40' : 'border-ink-56'
                          }`}
                          style={{
                            left: `${((Math.max(ghost.start, first) - first) / PER_BAND) * 100}%`,
                            width: `${((Math.min(ghost.end, first + PER_BAND - 1) - Math.max(ghost.start, first) + 1) / PER_BAND) * 100}%`,
                          }}
                        />
                      ) : null}

                      {here.map((season, i) => {
                        const s = Math.max(season.start, first)
                        const e = Math.min(season.end, first + PER_BAND - 1)
                        const opens = season.start >= first
                        const closes = season.end <= first + PER_BAND - 1
                        return (
                          <div
                            key={`${season.start}-${season.end}-${i}`}
                            className={`absolute top-[3px] bottom-[3px] flex items-center border ${
                              FILL[season.kind].bar
                            }`}
                            style={{
                              left: `${((s - first) / PER_BAND) * 100}%`,
                              width: `${((e - s + 1) / PER_BAND) * 100}%`,
                            }}
                          >
                            {opens ? (
                              <input
                                ref={focusOn === `${season.row}:${season.start}` ? justDrawn : null}
                                value={season.label}
                                onChange={(ev) => patch(season, { label: ev.target.value })}
                                onPointerDown={(ev) => ev.stopPropagation()}
                                placeholder="Name it"
                                aria-label={`Name for ${season.row}, ${spanOf(season)}`}
                                className={`w-full min-w-0 bg-transparent px-2 text-[0.8125rem] outline-none ${
                                  season.kind === '1'
                                    ? 'text-white placeholder:text-white/40'
                                    : 'text-ink placeholder:text-ink/40'
                                }`}
                              />
                            ) : null}
                            {closes ? (
                              <>
                                <button
                                  type="button"
                                  onPointerDown={(ev) => ev.stopPropagation()}
                                  onClick={() => remove(season)}
                                  aria-label={`Remove ${season.label || season.row}, ${spanOf(season)}`}
                                  className={`flex h-full w-8 shrink-0 items-center justify-center text-[1rem] leading-none ${
                                    season.kind === '1'
                                      ? 'text-white/60 hover:text-white'
                                      : 'text-ink/50 hover:text-ink'
                                  }`}
                                >
                                  ×
                                </button>
                                <span
                                  onPointerDown={(ev) => startResize(ev, season)}
                                  role="slider"
                                  tabIndex={0}
                                  aria-label={`Length of ${season.label || season.row}, in weeks`}
                                  aria-valuenow={Math.round((season.end - season.start + 1) / DAYS)}
                                  aria-valuemin={1}
                                  aria-valuemax={Math.floor((SPAN - season.start) / DAYS)}
                                  onKeyDown={(ev) => {
                                    if (ev.key === 'ArrowRight') {
                                      ev.preventDefault()
                                      patch(season, {
                                        end: Math.min(
                                          ceilingFor(season.row, season.start, season),
                                          season.end + DAYS,
                                        ),
                                      })
                                    }
                                    if (ev.key === 'ArrowLeft') {
                                      ev.preventDefault()
                                      patch(season, {
                                        end: Math.max(season.start + DAYS - 1, season.end - DAYS),
                                      })
                                    }
                                  }}
                                  style={{ touchAction: 'none' }}
                                  className="absolute inset-y-0 right-0 w-3 cursor-ew-resize focus:outline-none"
                                />
                              </>
                            ) : null}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>
    </div>
  )
}
