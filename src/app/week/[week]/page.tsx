import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Shell } from '@/components/Shell'
import { PageHeader } from '@/components/PageHeader'
import { Section } from '@/components/Section'
import { Quote } from '@/components/Quote'
import { ChapterVisual } from '@/components/ChapterVisual'
import { VideoEmbed } from '@/components/VideoEmbed'
import { DigestBody } from '@/components/DigestBody'
import { StyleRadar } from '@/components/StyleRadar'
import { WeekEntries } from '@/components/WeekEntries'
import { LastWeek } from '@/components/LastWeek'
import { ProgrammeProgress } from '@/components/ProgrammeProgress'
import { LockIcon } from '@/components/icons'
import type { TocItem } from '@/components/OnThisPage'
import { getWeek, moduleForWeek, tierInfo, weeks } from '@/content/programme'
import { getDigest } from '@/content/digests'
import { leadStyle } from '@/content/know-thyself'
import { Pulse } from '@/components/Pulse'
import { ReflectionAsk } from '@/components/ReflectionAsk'
import { ReflectionModal } from '@/components/ReflectionModal'
import { reflectionFor } from '@/content/journey'
import { baselineScores } from '@/lib/journey'
import { REFLECTION_WEEK, reflectionGate } from '@/content/reflection'
import { journeyDone } from '@/lib/journey'
import { isPulseWeek, pulseFor } from '@/content/pulse'
import { pulseAnswered } from '@/lib/pulse'
import { entriesForWeek } from '@/content/journal'
import { getMember, getMyScores, getProgress } from '@/lib/member'
import {
  clockFor,
  currentWeek,
  entryForToday,
  formatWeekRelease,
  formatWeekStart,
  isUnlocked,
} from '@/lib/cohort'
import { getWeekClose } from '@/lib/week-close'

export function generateStaticParams() {
  return weeks.map((w) => ({ week: String(w.number) }))
}

/*
 * The chapter that teaches the behavioural styles, and the only one that
 * prints the four cards under its digest.
 */
const STYLES_WEEK = 1

export default async function WeekPage({
  params,
  searchParams,
}: {
  params: Promise<{ week: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { week: weekParam } = await params
  const n = Number(weekParam)
  const week = getWeek(n)
  if (!week) notFound()

  const module = moduleForWeek(n)!
  const member = await getMember()
  const progress = member
    ? await getProgress(member.id)
    : { completedWeeks: new Set<number>(), completedItems: new Set<string>() }

  const tier = member?.tier ?? 'core'
  const isAdmin = member?.isAdmin ?? false

  const clock = clockFor(member)

  if (!isUnlocked(n, isAdmin, new Date(), clock)) {
    const open = currentWeek(new Date(), clock)
    return (
      <Shell>
        <PageHeader
          eyebrow={`Module ${String(module.number).padStart(2, '0')} · ${module.name}`}
          title={week.title}
          pills={
            <span className="pill">
              <LockIcon /> Locked
            </span>
          }
        />
        <Section label="Not yet">
          {clock.start ? (
            <p>
              This week opens on {formatWeekRelease(n, clock)}, alongside the digest in your inbox.
              The programme is released a week at a time.
            </p>
          ) : (
            /* No start date, so there is no day to name. Naming one from the
             * cohort would promise a date that is not theirs. */
            <p>
              Your programme has not started yet. Choose the day you want to begin and this chapter
              opens the evening before.
            </p>
          )}
          {open >= 1 && open <= weeks.length ? (
            <p>
              <Link href={`/week/${open}`}>Go to the current week</Link>
            </p>
          ) : null}
        </Section>
      </Shell>
    )
  }

  const digest = getDigest(n)
  /*
   * The four styles are printed with the Know Thyself chapter and nowhere else,
   * so the scores are only read on the one week that draws them.
   */
  const scores = n === STYLES_WEEK ? await getMyScores() : {}
  const entries = entriesForWeek(n)
  const quote = digest?.quote
  const prev = n > 1 ? getWeek(n - 1) : undefined
  const next =
    n < weeks.length && isUnlocked(n + 1, isAdmin, new Date(), clock) ? getWeek(n + 1) : undefined

  /*
   * This week's entries, and the week before it.
   *
   * Both are read here rather than in the components so the two round trips go
   * out together. The week before is only read when there is one: nobody has a
   * last week in week one.
   */
  /*
   * The module check-in, on the last chapter week of each module.
   *
   * Only shown once: a member who has scored it or closed it does not see it
   * again, which is read here rather than kept in the browser so clearing a
   * cache does not bring it back.
   */
  const pulse =
    member && isPulseWeek(n, tier, member.cohort) && !(await pulseAnswered(member.id, `w${n}`)) ? pulseFor(n) : undefined

  /*
   * `?preview=held` and `?preview=ask` force the final week's two states.
   *
   * Admin only, and the only way either can be looked at before a cohort
   * reaches week sixteen. An admin is never held, so opening the real page
   * shows the ask and never the week waiting behind it, and the state that
   * interrupts every member finishing the programme was the one state nobody
   * could see. Both run through the same gate as a member rather than setting
   * the flags directly, so what is reviewed is the behaviour under test in
   * scripts/check-reflection and not a second copy of it.
   */
  const wanted = (await searchParams).preview
  const previewing =
    isAdmin && n === REFLECTION_WEEK
      ? ((Array.isArray(wanted) ? wanted[0] : wanted) as 'held' | 'ask' | undefined)
      : undefined

  /*
   * The closing reflection, which leads the final week and holds it back.
   *
   * Read only on week sixteen, so no other week pays for the round trip. With
   * no member there is nothing to look up and nothing to hold: the middleware
   * does not let a signed out visitor this far anyway.
   */
  const { ask, hold } =
    previewing === 'held' || previewing === 'ask'
      ? reflectionGate({ week: n, done: false, isAdmin: previewing === 'ask' })
      : reflectionGate({
          week: n,
          done: member && n === REFLECTION_WEEK ? await journeyDone(member.id, 'reflection') : true,
          isAdmin,
        })

  if (hold) {
    /*
     * Asked over the week rather than on a page somewhere else.
     *
     * The week itself is still withheld here, by the server, exactly as it
     * was: what sits behind the glass is the chapter's own heading and the
     * ask, blurred, so the member can see where they are and that there is
     * one thing in the way. Serving the week's reading and blurring it in the
     * browser would be handing over the thing being held back (30 Nov 2026).
     */
    const theirTier = member?.tier ?? 'core'
    return (
      <Shell>
        <div className="reflection-behind" aria-hidden>
          <PageHeader
            eyebrow={`Module ${String(module.number).padStart(2, '0')} · ${module.name}`}
            title={week.title}
            pills={
              <>
                <span className="pill">Week {String(n).padStart(2, '0')} of 16</span>
                <span className="pill">{formatWeekStart(n, clock)}</span>
              </>
            }
          />
          <ReflectionAsk held />
        </div>
        <ReflectionModal
          spec={reflectionFor(theirTier)}
          firstName={member?.firstName ?? null}
          previous={member ? await baselineScores(member.id) : null}
          tierLabel={tierInfo(theirTier).label}
          next={{
            href: `/week/${REFLECTION_WEEK}`,
            title: 'That is the programme',
            body: 'Week sixteen is open now. Go back and read it through.',
            label: 'Back to the programme',
          }}
        />
      </Shell>
    )
  }

  const close = member ? await getWeekClose(member.id, n) : null
  const lastClose = member && prev ? await getWeekClose(member.id, prev.number) : null
  // Only the week in hand has a day to be on.
  const today = n === currentWeek(new Date(), clock) ? entryForToday(n, new Date(), clock) : undefined

  const toc: TocItem[] = [
    ...(ask ? [{ id: 'reflection', label: 'Before you start' }] : []),
    { id: 'overview', label: 'Overview' },
    ...(week.type === 'deload' && week.recap ? [{ id: 'why', label: 'Why this matters' }] : []),
    ...(week.type === 'deload' ? [] : [{ id: 'masterclass', label: 'Video masterclass' }]),
    { id: 'digest', label: 'Weekly digest' },
    ...(quote ? [{ id: 'journal', label: 'To close' }] : []),
  ]

  return (
    <Shell toc={toc}>
      <PageHeader
        eyebrow={`Module ${String(module.number).padStart(2, '0')} · ${module.name}`}
        title={week.title}
        pills={
          <>
            <span className="pill">Week {String(n).padStart(2, '0')} of 16</span>
            {week.topic ? <span className="pill">{week.topic}</span> : null}
            <span className="pill">
              {entries.length} {entries.length === 1 ? 'entry' : 'entries'}
            </span>
            <span className="pill">{formatWeekStart(n, clock)}</span>
          </>
        }
      />

      {/* First, because it is the only thing on the platform worth
        * interrupting somebody for. */}
      {ask ? <ReflectionAsk held={false} /> : null}

      {/* Where they are, then the week just gone. Both before the chapter
        * itself, because both are about arriving rather than reading. */}
      <ProgrammeProgress completedWeeks={[...progress.completedWeeks]} />

      {lastClose && prev ? (
        <LastWeek
          week={prev.number}
          title={prev.title}
          progress={lastClose}
          ticked={progress.completedWeeks.has(prev.number)}
        />
      ) : null}

      <Section id="overview">
        {week.opening.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
        <ChapterVisual week={n} />
      </Section>

      {week.type === 'deload' && week.recap ? (
        <Section id="why" label="Why this matters">
          <p>This module covered three chapters:</p>
          <ul>
            {week.recap.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
          <p>
            This week adds nothing new. Revisit what you have written, keep what is working, and be
            honest about what is not.
          </p>
        </Section>
      ) : null}

      {/* A deload week has no video. The module workshop runs live and the
        * week is for revisiting what is already written, so a keynote here
        * made the week off look like another thing to watch. */}
      {week.type === 'deload' ? null : (
        <Section id="masterclass" label="Video masterclass">
          <VideoEmbed youtubeId={week.youtubeId} title={`${week.title} masterclass`} />
          <p className="mt-4 !text-ink-56 text-[0.8125rem]">
            Chris walks through the chapter. Watch it before you start the week.
          </p>
        </Section>
      )}

      <Section id="digest" label="Weekly digest">
        {digest ? (
          <>
            <DigestBody
              nodes={digest.nodes}
              week={n}
              firstEntry={week.firstEntry}
              completedItems={[...progress.completedItems]}
            />
            <p className="label !mt-8">Chris</p>
            {n === STYLES_WEEK ? (
              <div className="!mt-10">
                <p className="label !mb-5">The four styles</p>
                <StyleRadar scores={scores} lead={leadStyle(scores)?.name} />
              </div>
            ) : null}
          </>
        ) : (
          <p className="!text-ink-56">
            The digest for this week is not loaded yet. It arrives by email on the Sunday evening
            and appears here at the same time.
          </p>
        )}

        {/*
          * The week's entries, which is what the foot of the digest is for.
          * Outside the conditional above on purpose: a week whose digest has
          * not been loaded still has seven entries to write.
          */}
        {close ? <WeekEntries progress={close} today={today} /> : null}
      </Section>

      {/* The entries are listed at the foot of the digest, so this is the quote. */}
      {quote ? (
        <Section id="journal" label="To close">
          <Quote lines={quote.lines} author={quote.author} />
        </Section>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-4 px-6 py-8 sm:px-10">
        <div className="flex gap-6">
          {prev ? (
            <Link href={`/week/${prev.number}`} className="label hover:!text-ink">
              ← {prev.title}
            </Link>
          ) : null}
          {next ? (
            <Link href={`/week/${next.number}`} className="label hover:!text-ink">
              {next.title} →
            </Link>
          ) : null}
        </div>
      </div>

      {pulse && <Pulse spec={pulse} firstName={member?.firstName ?? null} />}
    </Shell>
  )
}
