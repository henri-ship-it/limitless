import { redirect } from 'next/navigation'

import { StartForm } from './StartForm'
import { getMember } from '@/lib/member'
import { getSetup } from '@/lib/onboarding'
import { clockFor, currentWeek } from '@/lib/cohort'
import { DIGEST_SLOTS, placeName, slotLabel, zonedInstant } from '@/lib/start-date'

/**
 * Setting up, for a member on 5.0 (Henri, 29 Nov 2026).
 *
 * A page of its own, outside the Shell, so nobody sees the chapters before their
 * programme has begun. Core members arrive here after the baseline: it shows
 * today's date, whether a journal is on its way, and asks for a start date and
 * the time the weekly digest lands. Once chosen, it says when week 1 opens, and
 * until the day before it the date can still be moved. Pro members wait here
 * until their cohort is scheduled.
 */
export const dynamic = 'force-dynamic'
export const metadata = { title: 'Getting started · Limitless' }

/** When the next Pro cohort runs, as the site states it. */
const NEXT_PRO_COHORT = 'January 2027, date to be announced'

function longDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/London',
  })
}

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const member = await getMember()
  if (!member) redirect('/sign-in')

  const clock = clockFor(member)
  // Anybody whose programme is already running belongs on the Start Guide.
  if (clock.start && currentWeek(new Date(), clock) >= 1) redirect('/')

  const setup = await getSetup(member.id, member.cohort)
  const evergreen = member.enrolment === 'evergreen'
  if (evergreen && setup.applies && !setup.hasBaseline) redirect('/journey/baseline')

  const zone = member.timeZone || 'Europe/London'
  /* Movable until the first digest is queued in Kit, two days before it lands. */
  const movable = Boolean(
    clock.start && zonedInstant(clock.start, clock.releaseHour, zone).getTime() - 48 * 60 * 60 * 1000 > Date.now(),
  )
  const changing = (await searchParams).change !== undefined && movable

  return (
    <main className="flex min-h-[100dvh] items-start justify-center bg-bg px-5 py-10 sm:px-6 sm:py-16">
      <div className="w-full max-w-lg border border-line bg-surface p-6 sm:p-10">
        <p className="label !tracking-[0.18em] !text-ink">Limitless {member.tier === 'pro' ? 'Pro' : 'Core'}</p>

        {!evergreen && (
          <>
            <h1 className="mt-6 text-[1.625rem] leading-tight font-medium tracking-[-0.022em]">
              {member.firstName ? `You’re in, ${member.firstName}` : 'You’re in'}
            </h1>
            <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-72">
              {clock.start
                ? `Your cohort begins on ${longDate(clock.start)}. Week 1 opens here that morning.`
                : `Your cohort begins in ${NEXT_PRO_COHORT}. The programme opens here when it starts, and Chris will email you the dates, your WhatsApp invite and the onboarding call before then.`}
            </p>
            <p className="mt-6 text-[0.875rem] leading-relaxed text-ink-56">
              Nothing to do until then. Questions? Reply to any email from Chris.
            </p>
          </>
        )}

        {evergreen && clock.start && !changing && (
          <>
            <h1 className="mt-6 text-[1.625rem] leading-tight font-medium tracking-[-0.022em]">You’re all set</h1>
            <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-72">
              Your sixteen weeks begin on <b className="font-medium text-ink">{longDate(clock.start)}</b>. Your first
              weekly digest lands at {slotLabel(clock.releaseHour)} ({placeName(zone)} time) that day, and week 1 opens here at the same time.
              Each week after that opens seven days later, at the same hour.
            </p>
            <p className="mt-6 text-[0.875rem] leading-relaxed text-ink-56">
              {movable
                ? 'Until two days before, you can still move it.'
                : 'Your first digest is queued, so the date is fixed now.'}
            </p>
            {/* Into the platform for the walkthrough, with every week still locked until the start (Henri, 30 Nov 2026). */}
            <a href="/" className="mt-8 block bg-ink px-7 py-4 text-center text-[0.9375rem] font-medium text-surface transition-opacity hover:opacity-90">
              Take a look around the platform →
            </a>
            {movable && (
              <a href="/onboarding?change" className="mt-4 inline-block text-[0.9375rem] font-medium underline underline-offset-4">
                Change my start date
              </a>
            )}
          </>
        )}

        {evergreen && (!clock.start || changing) && (
          <>
            <h1 className="mt-6 text-[1.625rem] leading-tight font-medium tracking-[-0.022em]">When do you want to start?</h1>
            <StartForm
              journalOrdered={member.journalOrdered}
              boughtAt={member.createdAt}
              slots={DIGEST_SLOTS}
              current={clock.start ? { date: clock.start, hour: clock.releaseHour } : null}
            />
          </>
        )}
      </div>
    </main>
  )
}
