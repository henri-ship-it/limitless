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
 * at a time is three hundred and sixty four presses and says nothing about
 * where one stretch ends and the next begins, so a season is drawn here the
 * way an hour is blocked out on the schedule: press and drag, and what you get
 * is one thing with a name on it rather than a run of identical squares.
 *
 * Two kinds, because the instruction names two things to find, when to push
 * forward and when to recharge, and one shade cannot tell them apart.
 *
 * A drag may run past the end of a band. The bands are only how the book lays
 * fifty two weeks on one page, not a boundary in the year, so the pointer is
 * read against whichever band row it is over and a season can run from week
 * three to week eleven in one movement.
 */

/** Four weeks to a band, as the book sets it. */
const BAND = 4
const PER_BAND = BAND * DAYS
const BANDS = WEEKS / BAND

const TOOLS = [
  { kind: '1' as Kind, label: 'Push', hint: 'A stretch you expect to be going hard' },
  { kind: '2' as Kind, label: 'Recharge', hint: 'A stretch you are deliberately backing off' },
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
  const [tool, setTool] = useState<Kind>('1')
  const [draft, setDraft] = useState<Season | null>(null)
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
    const anchor = held.from || today || mondayOf(new Date())
    onChange([anchor, JSON.stringify(next)])
  }

  /** The day under the pointer, read against whichever band row it is over. */
  function dayAt(row: Track, clientX: number, clientY: number): number {
    let best: { band: number; box: DOMRect } | null = null
    for (let band = 0; band < BANDS; band += 1) {
      const el = rows.current.get(`${row}:${band}`)
      if (!el) continue
      const box = el.getBoundingClientRect()
      if (clientY >= box.top && clientY <= box.bottom) {
        best = { band, box }
        break
      }
      /* Past the last row, or above the first: take the nearest. */
      if (!best || Math.abs(clientY - box.top) < Math.abs(clientY - best.box.top)) {
        best = { band, box }
      }
    }
    if (!best) return 0
    const across = (clientX - best.box.left) / Math.max(1, best.box.width)
    const day = Math.floor(across * PER_BAND)
    return Math.min(SPAN - 1, Math.max(0, best.band * PER_BAND + Math.min(PER_BAND - 1, Math.max(0, day))))
  }

  const taken = (row: Track, day: number) => of(row).some((s) => day >= s.start && day <= s.end)

  /** A season cannot run into the next one along its own row. */
  function ceilingFor(row: Track, start: number, ignore?: Season): number {
    const next = of(row).find((s) => s !== ignore && s.start > start)
    return next ? next.start - 1 : SPAN - 1
  }

  function startDraw(event: React.PointerEvent, row: Track) {
    if (event.button !== 0) return
    /* On touch the page owns the gesture, so a tap makes one day and the
       handle does the rest. The same bargain the schedule strikes. */
    const drawable = event.pointerType !== 'touch'
    const start = dayAt(row, event.clientX, event.clientY)
    if (taken(row, start)) return

    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      /* Capture is a convenience. The window listeners below do the work. */
    }

    const ceiling = ceilingFor(row, start)
    setDraft({ row, start, end: start, kind: tool, label: '' })

    const anchor = { x: event.clientX, y: event.clientY }
    let scrolling = false

    const done = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', abandon)
    }
    const abandon = () => {
      done()
      setDraft(null)
    }
    const move = (e: PointerEvent) => {
      if (!drawable) {
        if (Math.hypot(e.clientX - anchor.x, e.clientY - anchor.y) > 8) {
          scrolling = true
          abandon()
        }
        return
      }
      const end = Math.min(ceiling, Math.max(start, dayAt(row, e.clientX, e.clientY)))
      setDraft({ row, start, end, kind: tool, label: '' })
    }
    const up = (e: PointerEvent) => {
      done()
      setDraft(null)
      if (scrolling) return
      const end = drawable
        ? Math.min(ceiling, Math.max(start, dayAt(row, e.clientX, e.clientY)))
        : start
      save([...held.seasons, { row, start, end, kind: tool, label: '' }])
      if (drawable) setFocusOn(`${row}:${start}`)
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
      const end = Math.min(ceiling, Math.max(season.start, dayAt(season.row, e.clientX, e.clientY)))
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

  const spanOf = (s: Season) => `week ${Math.floor(s.start / DAYS) + 1} to ${Math.floor(s.end / DAYS) + 1}`

  return (
    <div className="select-none">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {TOOLS.map((t) => (
          <button
            key={t.kind}
            type="button"
            onClick={() => setTool(t.kind)}
            aria-pressed={tool === t.kind}
            title={t.hint}
            className={`label flex items-center gap-2 border px-3 py-2 transition-colors ${
              tool === t.kind
                ? 'border-ink bg-ink !text-white'
                : 'border-line bg-surface hover:border-line-strong'
            }`}
          >
            <span
              aria-hidden
              className="inline-block h-3 w-3 border border-line"
              style={{ background: FILL[t.kind].chip }}
            />
            {t.label}
          </button>
        ))}
      </div>

      <p className="mb-4 text-[0.8125rem] leading-relaxed text-ink-56">
        Press and drag across the weeks to draw a stretch, and name it. Drag its right edge to make
        it longer or shorter. A stretch can run past the end of a row.
      </p>

      <div className="space-y-4 overflow-x-auto">
        {Array.from({ length: BANDS }, (_, band) => {
          const first = band * PER_BAND
          return (
            <div key={band} className="min-w-[34rem]">
              <div className="flex">
                <span className="label w-24 shrink-0 !text-ink-40">Week</span>
                {Array.from({ length: BAND }, (_, i) => {
                  const week = band * BAND + i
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

              {(['work', 'wellbeing'] as const).map((row) => {
                const here = [...of(row), ...(draft && draft.row === row ? [draft] : [])].filter(
                  (s) => s.end >= first && s.start < first + PER_BAND,
                )
                return (
                  <div key={row} className="flex items-stretch">
                    <span className="label w-24 shrink-0 self-center">
                      {row === 'work' ? 'Work' : 'Wellbeing'}
                    </span>
                    <div
                      ref={(el) => {
                        if (el) rows.current.set(`${row}:${band}`, el)
                        else rows.current.delete(`${row}:${band}`)
                      }}
                      onPointerDown={(e) => startDraw(e, row)}
                      style={{ touchAction: 'pan-y' }}
                      className="relative flex h-7 flex-1 cursor-crosshair"
                    >
                      {Array.from({ length: PER_BAND }, (_, i) => (
                        <span
                          key={i}
                          aria-hidden
                          className={`flex-1 border-t border-r border-b border-line first:border-l ${
                            i % DAYS === DAYS - 1 ? 'border-r-line-strong' : ''
                          }`}
                        />
                      ))}

                      {here.map((season, i) => {
                        const s = Math.max(season.start, first)
                        const e = Math.min(season.end, first + PER_BAND - 1)
                        const opens = season.start >= first
                        const closes = season.end <= first + PER_BAND - 1
                        const isDraft = season === draft
                        return (
                          <div
                            key={`${season.start}-${season.end}-${i}`}
                            className={`absolute top-[2px] bottom-[2px] flex items-center border ${
                              FILL[season.kind].bar
                            } ${isDraft ? 'opacity-50' : ''}`}
                            style={{
                              left: `${((s - first) / PER_BAND) * 100}%`,
                              width: `${((e - s + 1) / PER_BAND) * 100}%`,
                            }}
                          >
                            {opens && !isDraft ? (
                              <input
                                ref={focusOn === `${season.row}:${season.start}` ? justDrawn : null}
                                value={season.label}
                                onChange={(ev) => patch(season, { label: ev.target.value })}
                                onPointerDown={(ev) => ev.stopPropagation()}
                                placeholder="Name it"
                                aria-label={`Name for ${season.row}, ${spanOf(season)}`}
                                className={`w-full min-w-0 bg-transparent px-1.5 text-[0.75rem] outline-none ${
                                  season.kind === '1'
                                    ? 'text-white placeholder:text-white/40'
                                    : 'text-ink placeholder:text-ink/40'
                                }`}
                              />
                            ) : null}
                            {closes && !isDraft ? (
                              <>
                                <button
                                  type="button"
                                  onPointerDown={(ev) => ev.stopPropagation()}
                                  onClick={() => remove(season)}
                                  aria-label={`Remove ${season.label || season.row}, ${spanOf(season)}`}
                                  className={`shrink-0 px-1 text-[0.75rem] leading-none ${
                                    season.kind === '1' ? 'text-white/60 hover:text-white' : 'text-ink/50 hover:text-ink'
                                  }`}
                                >
                                  ×
                                </button>
                                <span
                                  onPointerDown={(ev) => startResize(ev, season)}
                                  role="slider"
                                  tabIndex={0}
                                  aria-label={`Length of ${season.label || season.row}, in days`}
                                  aria-valuenow={season.end - season.start + 1}
                                  aria-valuemin={1}
                                  aria-valuemax={SPAN - season.start}
                                  onKeyDown={(ev) => {
                                    if (ev.key === 'ArrowRight') {
                                      ev.preventDefault()
                                      patch(season, {
                                        end: Math.min(ceilingFor(season.row, season.start, season), season.end + 1),
                                      })
                                    }
                                    if (ev.key === 'ArrowLeft') {
                                      ev.preventDefault()
                                      patch(season, { end: Math.max(season.start, season.end - 1) })
                                    }
                                  }}
                                  style={{ touchAction: 'none' }}
                                  className="absolute inset-y-0 right-0 w-2 cursor-ew-resize focus:outline-none"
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
