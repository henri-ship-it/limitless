'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import { chooseStart } from './actions'
import {
  JOURNAL_DAYS,
  MAX_DAYS_AHEAD,
  addDays,
  placeName,
  slotAvailable,
  slotLabel,
  todayIn,
  validTimeZone,
} from '@/lib/start-date'

const button =
  'mt-8 w-full bg-ink px-7 py-4 text-[0.9375rem] font-medium text-surface transition-opacity hover:opacity-90 disabled:opacity-25'

function longDate(iso: string, weekday: 'long' | 'short' = 'long'): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', {
    weekday,
    day: 'numeric',
    month: weekday === 'long' ? 'long' : 'short',
    ...(weekday === 'long' ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  })
}

/**
 * Today, the journal, a start date and the digest hour, all in the member's own
 * time zone, which the browser tells us (Henri, 29 Nov 2026).
 */
export function StartForm({
  journalOrdered,
  boughtAt,
  slots,
  current,
}: {
  journalOrdered: boolean
  boughtAt: string | null
  slots: readonly number[]
  current: { date: string; hour: number } | null
}) {
  const [timeZone, setTimeZone] = useState('Europe/London')
  useEffect(() => {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (validTimeZone(zone)) setTimeZone(zone)
  }, [])

  const today = todayIn(timeZone)
  const dates = useMemo(() => {
    let first = addDays(today, 1)
    if (journalOrdered && boughtAt) {
      const arrives = addDays(todayIn(timeZone, new Date(boughtAt)), JOURNAL_DAYS)
      if (arrives > first) first = arrives
    }
    const out: string[] = []
    for (let iso = first; iso <= addDays(today, MAX_DAYS_AHEAD); iso = addDays(iso, 1)) {
      if (slots.some((hour) => slotAvailable(iso, hour, timeZone))) out.push(iso)
    }
    return out
  }, [today, journalOrdered, boughtAt, slots, timeZone])

  const [date, setDate] = useState<string>(current?.date ?? '')
  const [hour, setHour] = useState<number>(current?.hour ?? slots[0])
  const [problem, setProblem] = useState<string | null>(null)
  const [pending, start] = useTransition()

  const chosenDate = dates.includes(date) ? date : dates[0]
  const open = (slotHour: number) => Boolean(chosenDate) && slotAvailable(chosenDate, slotHour, timeZone)
  const chosenHour = open(hour) ? hour : (slots.find(open) ?? hour)

  return (
    <>
      <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-72">
        Today is <b className="font-medium text-ink">{longDate(today)}</b>.{' '}
        {journalOrdered
          ? 'Your printed journal is on its way, so the earliest start gives it time to arrive.'
          : 'You can start as soon as tomorrow.'}{' '}
        The sixteen weeks open one at a time from the day you pick.
      </p>

      <form
        className="mt-8"
        onSubmit={(event) => {
          event.preventDefault()
          if (!chosenDate) return
          setProblem(null)
          start(async () => {
            const result = await chooseStart(chosenDate, chosenHour, timeZone)
            if (result?.error) setProblem(result.error)
          })
        }}
      >
        <label htmlFor="start-date" className="label">Start date</label>
        <select
          id="start-date"
          value={chosenDate}
          onChange={(event) => setDate(event.target.value)}
          className="mt-2 w-full border border-line bg-bg px-4 py-3 text-[0.9375rem]"
        >
          {dates.map((iso) => (
            <option key={iso} value={iso}>
              {iso === addDays(today, 1) ? `Tomorrow · ${longDate(iso, 'short')}` : longDate(iso, 'short')}
            </option>
          ))}
        </select>

        <fieldset className="mt-7">
          <legend className="label">Your weekly digest lands at</legend>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {slots.map((slotHour) => (
              <label
                key={slotHour}
                className={`border px-3 py-3 text-center text-[0.9375rem] ${
                  !open(slotHour) ? 'cursor-not-allowed opacity-30' : 'cursor-pointer'
                } ${chosenHour === slotHour ? 'border-ink bg-ink text-surface' : 'border-line bg-bg'}`}
              >
                <input
                  type="radio"
                  name="digest-hour"
                  value={slotHour}
                  checked={chosenHour === slotHour}
                  disabled={!open(slotHour)}
                  onChange={() => setHour(slotHour)}
                  className="sr-only"
                />
                {slotLabel(slotHour)}
              </label>
            ))}
          </div>
          <p className="mt-2 text-[0.8125rem] text-ink-56">
            Your time ({placeName(timeZone)}), on the day each week begins.
          </p>
        </fieldset>

        {problem && <p className="mt-5 text-[0.875rem] text-[#b42318]">{problem}</p>}

        <button type="submit" disabled={pending || !chosenDate} className={button}>
          {pending ? 'Saving…' : 'Start my sixteen weeks'}
        </button>
      </form>
    </>
  )
}
