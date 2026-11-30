'use client'

import { REFLECTION, questionsOf } from '@/content/journey'
import { POINTS, PULSE_CHAPTERS, PULSE_WEEKS, elitePulseFor, pulseFor } from '@/content/pulse'
import { since } from '@/lib/format'

/**
 * What a member has said about the programme, as opposed to in it.
 *
 * Both of these were already being collected and neither was being read. The
 * check-ins land on `profiles.assessment.pulse` and the closing reflection on
 * `.reflection`, beside the baseline, and nothing on the admin page rendered
 * either, so the most quotable thing a member ever writes was reachable only
 * by querying the database by hand.
 *
 * Kept out of the record's tabs on purpose. Those are the evidence of someone
 * working: what they wrote, what they were told, who they spoke to. This is
 * the member talking back about the thing, which is a different question and
 * is usually being looked for on its own.
 */

export type Reflection = {
  scores?: Record<string, number>
  answers?: Record<string, unknown>
  takenAt?: string
}

export type Pulses = Record<
  string,
  { score?: number; words?: string; chapter?: string | null; dismissed?: boolean; at?: string }
>

/** The three that are the testimonial, in the order the reflection asks them. */
const QUOTABLE = ['insight', 'win', 'breakthrough', 'advice']

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="!mb-0 text-[0.9375rem] !text-ink-56">{children}</p>
}

/**
 * The closing reflection: the same six scales as week one, then the writing.
 *
 * The writing comes first. The scales are the measurable half and the reason
 * the six are worded identically, but the sentences are what anybody opening
 * this page is actually after.
 */
export function ClosingReflection({
  filled,
  baseline,
}: {
  filled?: Reflection
  baseline?: Reflection
}) {
  const answers = filled?.answers
  if (!answers || !Object.keys(answers).length) {
    return (
      <Empty>
        No reflection yet. It is asked at the top of week sixteen and lands here as soon as they
        answer it.
      </Empty>
    )
  }

  const asked = new Map(questionsOf(REFLECTION).map((q) => [q.id, q.text]))
  const written = QUOTABLE.filter((id) => typeof answers[id] === 'string' && answers[id])
  const other = Object.keys(answers).filter(
    (id) => !QUOTABLE.includes(id) && typeof answers[id] === 'string' && answers[id],
  )

  const recommend = typeof answers.recommend === 'number' ? answers.recommend : null
  const valuable = Array.isArray(answers.valuable) ? (answers.valuable as string[]) : []

  /* Where they finished against where they started, worst climb first, so the
     thing that did not move is the thing read first. */
  const climb = Object.entries(filled?.scores ?? {})
    .map(([domain, now]) => ({ domain, now, was: baseline?.scores?.[domain] }))
    .sort((a, b) => (a.now - (a.was ?? 0)) - (b.now - (b.was ?? 0)))

  return (
    <div>
      <p className="label !mb-4">
        {filled?.takenAt ? `Answered ${since(filled.takenAt)}` : 'Answered'}
        {recommend !== null ? ` · would recommend ${recommend} out of 10` : ''}
      </p>

      <dl className="!mb-0 space-y-5">
        {[...written, ...other].map((id) => (
          <div key={id}>
            <dt className="!mb-1 text-[0.8125rem] font-semibold text-ink">{asked.get(id) ?? id}</dt>
            <dd className="!mb-0 text-[0.9375rem] leading-relaxed text-ink-72">
              {String(answers[id])}
            </dd>
          </div>
        ))}
      </dl>

      {valuable.length > 0 && (
        <p className="!mt-5 !mb-0 text-[0.9375rem] leading-relaxed">
          <span className="font-semibold">What did the work:</span> {valuable.join(', ')}.
        </p>
      )}

      {climb.length > 0 && (
        <div className="!mt-6">
          <p className="label !mb-3">Against week one</p>
          <ul className="!mb-0 space-y-1 text-[0.9375rem] text-ink-72">
            {climb.map(({ domain, now, was }) => (
              <li key={domain}>
                {domain}: {was === undefined ? `${now}, no baseline to compare` : (
                  <>
                    {was} → {now} <span className="text-ink-56">({now - was >= 0 ? '+' : ''}{now - was})</span>
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

/** Every check-in slot, in the order a member meets them. */
function slots(elite: boolean) {
  return elite
    ? PULSE_CHAPTERS.map((n) => ({ key: `c${n}`, title: elitePulseFor(n)?.moduleTitle ?? `Chapter ${n}`, when: `Chapter ${n}` }))
    : PULSE_WEEKS.map((n) => ({ key: `w${n}`, title: pulseFor(n)?.moduleTitle ?? `Week ${n}`, when: `Week ${n}` }))
}

/**
 * The module check-ins, asked in the last chapter week of each module.
 *
 * Every slot is listed whether or not it was answered, because a run of
 * dismissals is itself worth seeing and a member who answered once and then
 * stopped is a different story from one who has not reached the second yet.
 */
export function CheckIns({ pulse, elite }: { pulse?: Pulses; elite: boolean }) {
  const held = pulse ?? {}
  const rows = slots(elite).map((slot) => ({ ...slot, given: held[slot.key] }))

  if (!rows.some((row) => row.given)) {
    return (
      <Empty>
        No check-ins yet. One is asked at the end of each module, from the {elite ? 'first' : 'third'}{' '}
        {elite ? 'chapter' : 'week'} onwards.
      </Empty>
    )
  }

  return (
    <ul className="!mb-0 space-y-5">
      {rows.map(({ key, title, when, given }) => {
        const point = POINTS.find((p) => p.value === given?.score)
        return (
          <li key={key}>
            <p className="label !mb-1">
              {when} · {title}
            </p>
            {!given ? (
              <p className="!mb-0 text-[0.9375rem] !text-ink-56">Not reached yet.</p>
            ) : given.score ? (
              <>
                <p className="!mb-1 text-[0.9375rem]">
                  {point?.label ?? given.score} <span className="text-ink-56">({given.score} of 5)</span>
                </p>
                {given.words ? (
                  <p className="!mb-0 text-[0.9375rem] leading-relaxed text-ink-72">{given.words}</p>
                ) : (
                  <p className="!mb-0 text-[0.9375rem] !text-ink-56">Scored it, wrote nothing.</p>
                )}
              </>
            ) : (
              <p className="!mb-0 text-[0.9375rem] !text-ink-56">Closed it without answering.</p>
            )}
          </li>
        )
      })}
    </ul>
  )
}
