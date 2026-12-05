'use client'

import { useEffect, useState } from 'react'

/**
 * A month to mark recovery into, before it is needed.
 *
 * The printed page is a five week grid with room to write on each day, and
 * the entry used to say so: the exercise was a note telling the member the
 * calendars were in their book. That is fine for somebody sitting with the
 * book and no use at all to anybody else, so the month is here now.
 *
 * Saved as the first of the month followed by one line per cell, so it goes
 * through the same field as every other answer. The month is fixed by the
 * first thing written in it rather than read from the clock each time, or a
 * plan made in March would be showing April's dates by April.
 */

const COLUMNS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const CELLS = 35

/** The first of the month a date falls in, as YYYY-MM-DD. */
export function firstOfMonth(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`
}

function monthFacts(from: string) {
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

export function MonthGrid({
  value,
  onChange,
}: {
  value: string[] | undefined
  onChange: (next: string[]) => void
}) {
  const [from = '', ...saved] = value ?? []
  const notes = Array.from({ length: CELLS }, (_, i) => saved[i] ?? '')

  /* Worked out after hydration so the first paint matches the server's. */
  const [thisMonth, setThisMonth] = useState<string | null>(null)
  useEffect(() => setThisMonth(firstOfMonth(new Date())), [])

  const showing = from || thisMonth || ''
  const facts = showing ? monthFacts(showing) : null

  function write(index: number, text: string) {
    const next = [...notes]
    next[index] = text
    onChange([from || thisMonth || firstOfMonth(new Date()), ...next])
  }

  return (
    <div>
      <p className="label !mb-3">{facts ? facts.name : 'This month'}</p>

      <div className="overflow-x-auto">
        <div className="min-w-[34rem]">
          <div className="grid grid-cols-7">
            {COLUMNS.map((name) => (
              <span key={name} className="label border-b border-line px-2 py-2 !text-ink-40">
                {name}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {Array.from({ length: CELLS }, (_, cell) => {
              const date = facts ? cell - facts.offset + 1 : 0
              const real = Boolean(facts) && date >= 1 && date <= facts!.length
              return (
                <div
                  key={cell}
                  className={`min-h-[4.5rem] border-r border-b border-line p-1.5 [&:nth-child(7n+1)]:border-l ${
                    real ? '' : 'bg-ink-3'
                  }`}
                >
                  {real ? (
                    <>
                      <span className="label block !text-ink-40">{date}</span>
                      <textarea
                        value={notes[cell]}
                        onChange={(e) => write(cell, e.target.value)}
                        rows={2}
                        aria-label={`${date} ${facts!.name}`}
                        className="mt-1 w-full resize-none border-0 bg-transparent p-0 text-[0.8125rem] leading-snug outline-none placeholder:text-ink-24 focus:ring-0"
                      />
                    </>
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
