import { notFound } from 'next/navigation'

import { Journey } from './Journey'
import { journeyFor, reflectionFor, JOURNEYS } from '@/content/journey'
import { WELCOME_CALL, tierInfo } from '@/content/programme'
import { getMember } from '@/lib/member'
import { baselineScores } from '@/lib/journey'
import { REFLECTION_WEEK } from '@/content/reflection'
import { createClient } from '@/lib/supabase/server'
import { supabaseConfigured } from '@/lib/env'

/**
 * The baseline and the reflection.
 *
 * Not under `/assessment`, which is the printed-QR namespace and is public
 * because a journal in somebody's hands cannot be reissued. These two are
 * handed out from inside the programme, so they sit behind the sign-in like
 * the rest of it. That has a second benefit: the member is already known, so
 * nobody is asked for their address and nothing can be filed against the
 * wrong one.
 */
export const dynamic = 'force-dynamic'

export function generateStaticParams() {
  return JOURNEYS.map((journey) => ({ slug: journey.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const journey = journeyFor(slug)
  return { title: journey ? `${journey.title} · Limitless` : 'Not found' }
}

/**
 * Where the reflection lets somebody out.
 *
 * It used to end on the scores with nothing to click, so the last thing a
 * member did on the programme was reach a dead end on a page that is not even
 * part of it.
 */
const BACK_TO_WEEK = {
  href: `/week/${REFLECTION_WEEK}`,
  title: 'That is the programme',
  body: 'Week sixteen is open. Go back and read it through.',
  label: 'Back to the programme',
}

/** Where the example member started, so the example reflection has a distance. */
const EXAMPLE_BASELINE: Record<string, number> = {
  Performance: 50,
  Clarity: 33,
  Energy: 50,
  Resilience: 33,
  Alignment: 17,
  Fulfilment: 50,
}

export default async function JourneyPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { slug } = await params
  const journey = journeyFor(slug)
  if (!journey) notFound()

  const member = await getMember()
  const tier = member?.tier ?? 'core'
  const info = tierInfo(tier)

  /*
   * The reflection asks which parts did the work, and only offers the parts
   * this member had. Core worked through it alone, so the workshops, the
   * drop-ins, the group and Chris are not on their list.
   */
  const spec = journey.slug === 'reflection' ? reflectionFor(tier) : journey

  /*
   * `?preview` opens on a finished result built from made-up answers, so the
   * page can be looked at without sitting it. Nothing is scored or saved.
   */
  const asked = (await searchParams).preview
  const value = Array.isArray(asked) ? asked[0] : asked
  /* `?preview=walk` runs the flow from the start; any other value opens on a
     finished example result. */
  const preview: 'no' | 'result' | 'walk' =
    value === undefined ? 'no' : value === 'walk' ? 'walk' : 'result'

  return (
    <Journey
      spec={spec}
      firstName={member?.firstName ?? null}
      /*
       * Pro and Elite finish on booking the welcome call. Core and Elevate are
       * worked through alone and are sent to chapter one instead; showing them
       * a link to Chris's calendar would be offering something they have not
       * bought. In preview, Pro's ending is shown, because that is the one
       * worth checking.
       */
      welcomeCall={info.welcomeCall || preview !== 'no' ? WELCOME_CALL : null}
      /*
       * The reflection measures against the member's own baseline. The
       * example needs one too, or the page it shows is the one somebody
       * without a baseline gets, which is not the page worth reviewing.
       */
      previous={
        journey.slug !== 'reflection'
          ? null
          : preview !== 'no'
            ? EXAMPLE_BASELINE
            : member
              ? await baselineScores(member.id)
              : null
      }
      preview={preview}
      /* Chris's welcome before the baseline: Core has its own (Henri, 30 Nov 2026). */
      welcomeVideo={journey.slug === 'baseline' ? ((member?.tier ?? 'core') === 'core' ? 'ZTCUSWI3lC4' : 'JgZa32Hk0DI') : null}
      tierLabel={info.label}
      /*
       * A Core member still setting up goes on to choose their start date
       * rather than to a chapter that has not opened yet (29 Nov 2026).
       */
      next={
        journey.slug === 'baseline' && member?.enrolment === 'evergreen' && !member.programmeStartDate
          ? {
              href: '/onboarding',
              title: 'Choose your start date',
              body: 'Last step. Pick the day your sixteen weeks begin and the time your weekly digest lands.',
              label: 'Choose my start date',
            }
          : journey.slug === 'reflection'
            ? BACK_TO_WEEK
            : null
      }
    />
  )
}
