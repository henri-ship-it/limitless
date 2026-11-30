'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

import { Points } from '@/components/Points'
import {
  DOMAINS,
  biggestMove,
  lengthOf,
  movement,
  spineScores,
  type Interstitial,
  type Journey as Spec,
  type Movement,
  type Question,
} from '@/content/journey'
import { painFor, reviewsFor, testimonialsFor, type Testimonial } from '@/content/testimonials'
import { Messages } from '@/components/Messages'
import { DayCurve } from './DayCurve'

/**
 * One run through the baseline or the reflection.
 *
 * Built as rounds rather than as a form. The thing being replaced was between
 * 38 and 61 questions on one page, and the complaint about it was never the
 * questions, it was that handing over all of that bought you nothing until the
 * end. So: five short rounds, each announced, each followed by something given
 * back, and a bar that only ever moves forward.
 *
 * One question on screen at a time, which costs a tap and buys attention. The
 * open questions are the point of the exercise and nobody writes three good
 * paragraphs on a page that is also showing them thirty sliders.
 */

type Stage =
  | { at: 'welcome' }
  | { at: 'intro' }
  | { at: 'round'; round: number }
  | { at: 'question'; round: number; index: number }
  | { at: 'between'; round: number }
  | { at: 'sending' }
  | { at: 'done' }

export type Answers = Record<string, number | string | string[]>

export function Journey({
  spec,
  firstName,
  welcomeCall,
  /** The member's baseline, when they have one. Only the reflection uses it. */
  previous,
  preview = 'no',
  next = null,
  welcomeVideo = null,
  tierLabel = null,
}: {
  spec: Spec
  firstName: string | null
  welcomeCall: string | null
  /** Chris's welcome, shown before the baseline begins (Henri, 30 Nov 2026). A YouTube id. */
  welcomeVideo?: string | null
  /** The member's plan, for the pill on their starting point: "Core", "Pro". */
  tierLabel?: string | null
  /** Where a baseline taken during onboarding leads, in place of chapter one. */
  next?: { href: string; title: string; body: string; label: string } | null
  previous: Record<string, number> | null
  /*
   * 'result' opens on a finished example, for looking at the page without
   * filling it in. 'walk' runs the real thing from the start with nothing
   * pre-filled, for clicking through the flow; it ends on the example result
   * rather than saving, because there is nobody signed in to save it against.
   */
  preview?: 'no' | 'result' | 'walk'
}) {
  const example = preview !== 'no'
  const [stage, setStage] = useState<Stage>(
    preview === 'result' ? { at: 'done' } : spec.slug === 'baseline' && welcomeVideo ? { at: 'welcome' } : { at: 'intro' },
  )
  const [answers, setAnswers] = useState<Answers>(preview === 'result' ? EXAMPLE : {})
  const [problem, setProblem] = useState<string | null>(null)

  const total = useMemo(() => lengthOf(spec), [spec])


  /** How many questions sit before the start of a round. */
  function offsetOf(round: number): number {
    return spec.rounds.slice(0, round).reduce((sum, r) => sum + r.questions.length, 0)
  }

  function answered(question: Question): boolean {
    const value = answers[question.id]
    if (question.kind === 'text') return question.optional ? true : typeof value === 'string' && value.trim().length > 0
    if (question.kind === 'multi' || question.kind === 'rank') {
      const picked = Array.isArray(value) ? value : []
      return question.kind === 'rank' ? picked.length === question.limit : picked.length > 0
    }
    return value !== undefined
  }

  function set(id: string, value: number | string | string[]) {
    setAnswers((held) => ({ ...held, [id]: value }))
  }

  /*
   * Adding and removing a pick, worked out from the answers as they are at the
   * moment of the tap rather than from the render that drew the button.
   *
   * Two taps inside one frame, which is a double tap or an impatient thumb,
   * both read the same list if this is computed from a closure, so the second
   * overwrites the first and a pick silently vanishes. Doing it inside the
   * updater is the only version that cannot drop one.
   */
  function toggle(id: string, option: string, limit: number) {
    setAnswers((held) => {
      const picked = Array.isArray(held[id]) ? (held[id] as string[]) : []
      const on = picked.includes(option)
      if (!on && picked.length >= limit) return held
      return { ...held, [id]: on ? picked.filter((p) => p !== option) : [...picked, option] }
    })
  }

  /** One question back, stepping into the round before when at its start. */
  function back(round: number, index: number) {
    if (index > 0) return setStage({ at: 'question', round, index: index - 1 })
    if (round === 0) return setStage({ at: 'intro' })
    const before = spec.rounds[round - 1]
    setStage({ at: 'question', round: round - 1, index: before.questions.length - 1 })
  }

  function advance(round: number, index: number) {
    const questions = spec.rounds[round].questions
    if (index + 1 < questions.length) {
      setStage({ at: 'question', round, index: index + 1 })
      return
    }
    if (spec.rounds[round].interstitial) {
      setStage({ at: 'between', round })
      return
    }
    nextRound(round)
  }

  function nextRound(round: number) {
    if (round + 1 < spec.rounds.length) setStage({ at: 'round', round: round + 1 })
    else void send()
  }

  async function send() {
    setStage({ at: 'sending' })
    setProblem(null)
    const startedAt = Date.now()
    // Walking the flow signed out has nothing to save it against, so it shows
    // the result it has rather than failing on a 401 at the final step.
    if (preview === 'walk') {
      await new Promise((done) => setTimeout(done, WORKING_MS))
      setStage({ at: 'done' })
      return
    }
    try {
      const response = await fetch(`/api/journey/${spec.slug}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers }),
      })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload?.error ?? 'That did not save')
      const held = Date.now() - startedAt
      if (held < WORKING_MS) await new Promise((done) => setTimeout(done, WORKING_MS - held))
      setStage({ at: 'done' })
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'That did not save')
      setStage({ at: 'between', round: spec.rounds.length - 1 })
    }
  }

  if (stage.at === 'welcome' && welcomeVideo) {
    return (
      <Card wide>
        <div className="welcome-in">
          <p className="label text-accent">Welcome to Limitless{tierLabel ? ` ${tierLabel}` : ''}</p>
          <h1 className="mt-3 font-caption text-[2.5rem] leading-[0.95] font-bold tracking-[-0.01em] uppercase">
            {firstName ? `You’re in, ${firstName}` : 'You’re in'}
          </h1>
          <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-72">
            Before anything else, a hello from Chris. Press play, then we’ll get you set up.
          </p>
          <div className="welcome-video mt-7">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${welcomeVideo}?rel=0&modestbranding=1&playsinline=1`}
              title="A welcome from Chris"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
          <button type="button" onClick={() => setStage({ at: 'intro' })} className={button}>
            Let’s go →
          </button>
        </div>
      </Card>
    )
  }

  if (stage.at === 'intro') {
    return (
      <Card>
        <h1 className="font-caption text-[2.5rem] leading-[0.95] font-bold tracking-[-0.01em] uppercase">
          {spec.title}
        </h1>
        <p className="mt-5 text-[1.0625rem] leading-relaxed text-ink-72">{spec.lead}</p>

        <ul className="mt-9 space-y-5">
          {spec.steps.map((step) => (
            <li key={step.title}>
              <p className="text-[0.9375rem] font-medium">{step.title}</p>
              <p className="mt-1 text-[0.9375rem] leading-relaxed text-ink-56">{step.detail}</p>
            </li>
          ))}
        </ul>

        <button type="button" onClick={() => setStage({ at: 'round', round: 0 })} className={button}>
          {firstName ? `Start, ${firstName}` : 'Start'}
        </button>
      </Card>
    )
  }

  if (stage.at === 'round') {
    const round = spec.rounds[stage.round]
    return (
      <Card>
        <Progress done={offsetOf(stage.round)} total={total} />
        <p className="mt-10 font-mono text-[0.6875rem] tracking-[0.12em] text-ink-40 uppercase">
          Round {stage.round + 1} of {spec.rounds.length}
        </p>
        <h2 className="mt-3 font-caption text-[2.25rem] leading-[0.95] font-bold uppercase">
          {round.title}
        </h2>
        <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-72">{round.lead}</p>
        <p className="mt-6 text-[0.875rem] text-ink-40">
          {round.questions.length} {round.questions.length === 1 ? 'question' : 'questions'}
        </p>
        <button
          type="button"
          onClick={() => setStage({ at: 'question', round: stage.round, index: 0 })}
          className={button}
        >
          Go
        </button>
      </Card>
    )
  }

  if (stage.at === 'question') {
    const round = spec.rounds[stage.round]
    const question = round.questions[stage.index]
    const done = offsetOf(stage.round) + stage.index
    return (
      <Card wide={question.kind === 'rank' || question.kind === 'multi'}>
        <Progress done={done} total={total} />
        <div className="mt-9">
          <Ask
            question={question}
            value={answers[question.id]}
            onChange={(value) => set(question.id, value)}
            onToggle={(option, limit) => toggle(question.id, option, limit)}
            /*
             * A question with one answer moves on by itself.
             *
             * Tapping the answer and then tapping Next is the same decision
             * twice, and on a fourteen question form that is thirteen taps
             * nobody needed to make. The short pause is so the choice is seen
             * to land before the screen changes; without it the tap feels
             * like it went somewhere else.
             *
             * The questions that take several answers, or typing, keep their
             * button, because there is no moment where the software can tell
             * somebody is finished.
             */
            onAnswered={() => {
              window.setTimeout(() => advance(stage.round, stage.index), 240)
            }}
          />
        </div>
        <div className="mt-10 flex items-center gap-5">
          <button
            type="button"
            onClick={() => back(stage.round, stage.index)}
            className="text-[0.875rem] text-ink-40 transition-colors hover:text-ink"
          >
            Back
          </button>

          {!SELF_ADVANCING.includes(question.kind) && (
            <button
              type="button"
              disabled={!answered(question)}
              onClick={() => advance(stage.round, stage.index)}
              className={`${button} !mt-0`}
            >
              {stage.index + 1 === round.questions.length ? 'Finish the round' : 'Next'}
            </button>
          )}

          {question.kind === 'text' && question.optional && !answered(question) && (
            <button
              type="button"
              onClick={() => advance(stage.round, stage.index)}
              className="text-[0.875rem] text-ink-40 underline underline-offset-4 hover:text-ink"
            >
              Skip
            </button>
          )}
        </div>
      </Card>
    )
  }

  if (stage.at === 'between') {
    const round = spec.rounds[stage.round]
    return (
      <Card>
        <Progress done={offsetOf(stage.round) + round.questions.length} total={total} />
        <div className="mt-10">
          {round.interstitial && (
            <Between piece={round.interstitial} answers={answers} previous={previous} />
          )}
        </div>
        {problem && <p className="mt-6 text-[0.875rem] text-flame">{problem}</p>}
        <button type="button" onClick={() => nextRound(stage.round)} className={button}>
          {stage.round + 1 < spec.rounds.length ? 'Keep going' : 'See where that leaves you'}
        </button>
      </Card>
    )
  }

  if (stage.at === 'sending') {
    return (
      <Card fill>
        <Working baseline={spec.slug === 'baseline'} />
      </Card>
    )
  }

  return (
    <Result
      spec={spec}
      answers={answers}
      previous={previous}
      welcomeCall={welcomeCall}
      preview={example}
      next={next}
      firstName={firstName}
      tierLabel={tierLabel}
    />
  )
}

/* ------------------------------------------------------------------ asking */

/** The kinds that are finished the moment one thing is tapped. */
const SELF_ADVANCING: Question['kind'][] = ['scale', 'choice', 'score']

function Ask({
  question,
  value,
  onChange,
  onToggle,
  onAnswered,
}: {
  question: Question
  value: number | string | string[] | undefined
  onChange: (value: number | string | string[]) => void
  /** Adding or removing one pick, for the questions that take several. */
  onToggle: (option: string, limit: number) => void
  /** Called when a one-answer question has its answer. */
  onAnswered: () => void
}) {
  const take = (next: number | string) => {
    onChange(next)
    onAnswered()
  }
  const heading = (
    <>
      <h2 className="text-[1.375rem] leading-snug font-medium tracking-[-0.015em]">
        {question.text}
      </h2>
      {'help' in question && question.help && (
        <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-ink-56">{question.help}</p>
      )}
    </>
  )

  if (question.kind === 'scale') {
    return (
      <>
        {heading}
        <Points
          value={typeof value === 'number' ? value : null}
          onChange={take}
          low={question.low}
          high={question.high}
          label={question.text}
        />
      </>
    )
  }

  if (question.kind === 'choice') {
    return (
      <>
        {heading}
        <div className="mt-8 space-y-2.5" role="radiogroup" aria-label={question.text}>
          {question.options.map((option) => (
            <Option
              key={option}
              label={option}
              picked={value === option}
              onClick={() => take(option)}
            />
          ))}
        </div>
      </>
    )
  }

  if (question.kind === 'multi' || question.kind === 'rank') {
    const picked = Array.isArray(value) ? value : []
    const full = picked.length >= question.limit
    return (
      <>
        {heading}
        <p className="mt-4 font-mono text-[0.6875rem] tracking-[0.1em] text-ink-40 uppercase">
          {picked.length} of {question.limit} chosen
        </p>
        <div className="mt-5 space-y-2.5">
          {question.options.map((option) => {
            const place = picked.indexOf(option)
            const on = place > -1
            return (
              <Option
                key={option}
                label={option}
                picked={on}
                /* Ranked picks carry the order they were tapped in, which is
                   the ranking. Untapping one closes the gap behind it. */
                rank={question.kind === 'rank' && on ? place + 1 : undefined}
                disabled={!on && full}
                onClick={() => onToggle(option, question.limit)}
              />
            )
          })}
        </div>
      </>
    )
  }

  if (question.kind === 'score') {
    return (
      <>
        {heading}
        <div className="mt-8 flex flex-wrap gap-1.5" role="radiogroup" aria-label={question.text}>
          {Array.from({ length: 11 }, (_, n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={value === n}
              onClick={() => take(n)}
              className={`h-11 w-11 border text-[0.9375rem] transition-colors ${
                value === n
                  ? 'border-ink bg-ink text-surface'
                  : 'border-line text-ink-56 hover:border-line-strong hover:text-ink'
              }`}
            >
              {n}
            </button>
          ))}
        </div>
        <div className="mt-3 flex justify-between text-[0.8125rem] text-ink-40">
          <span>{question.lowLabel}</span>
          <span>{question.highLabel}</span>
        </div>
      </>
    )
  }

  return (
    <>
      {heading}
      <textarea
        value={typeof value === 'string' ? value : ''}
        onChange={(event) => onChange(event.target.value)}
        placeholder={question.placeholder}
        rows={question.length === 'long' ? 7 : 3}
        className="mt-7 w-full resize-none border border-line bg-bg px-4 py-3.5 text-[1.0625rem] leading-relaxed outline-none focus:border-line-strong"
      />
    </>
  )
}

function Option({
  label,
  picked,
  rank,
  disabled,
  onClick,
}: {
  label: string
  picked: boolean
  rank?: number
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={picked}
      disabled={disabled}
      onClick={onClick}
      className={`flex w-full items-center gap-3.5 border px-4 py-3.5 text-left text-[0.9375rem] leading-snug transition-colors ${
        picked
          ? 'border-accent bg-accent-soft text-ink'
          : disabled
            ? 'border-line text-ink-20'
            : 'border-line text-ink-72 hover:border-line-strong hover:text-ink'
      }`}
    >
      <span
        aria-hidden
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-[0.6875rem] ${
          picked ? 'border-accent bg-accent text-surface' : 'border-line-strong'
        }`}
      >
        {picked ? (rank ?? '✓') : ''}
      </span>
      {label}
    </button>
  )
}

/* ------------------------------------------------------- between the rounds */

function Between({
  piece,
  answers,
  previous,
}: {
  piece: Interstitial
  answers: Answers
  previous: Record<string, number> | null
}) {
  if (piece.kind === 'stat') {
    return (
      <div>
        <p className="font-caption text-[4rem] leading-[0.85] font-bold text-ink">
          {piece.figure}
        </p>
        <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink">{piece.of}</p>
        <p className="mt-5 text-[0.9375rem] leading-relaxed text-ink-56">{piece.note}</p>
      </div>
    )
  }

  if (piece.kind === 'quote') {
    const obstacles = Array.isArray(answers.obstacles) ? answers.obstacles : []
    const pain: Testimonial['pain'] | undefined =
      piece.pain === 'matched' ? painFor(obstacles) : piece.pain
    const quotes = testimonialsFor(pain, 2)
    return (
      <div>
        <h2 className="font-caption text-[1.5rem] leading-[1] font-bold uppercase">
          Others who were here
        </h2>
        <div className="mt-5">
          <Messages messages={quotes} />
        </div>
      </div>
    )
  }

  /* A readback: their own answer, or their own movement, shown straight back. */
  if (piece.from === '__delta__') {
    const moves = previous ? movement(previous, spineScores(answers as Record<string, unknown>)) : []
    const best = biggestMove(moves)
    return (
      <div>
        <Eyebrow>{piece.frame}</Eyebrow>
        {best && best.change > 0 ? (
          <>
            <p className="mt-6 font-caption text-[3.5rem] leading-[0.85] font-bold">
              {best.before} <span className="text-ink-20">to</span> {best.after}
            </p>
            <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-72">
              {best.domain} moved further than anything else. That is your own number against your
              own number, sixteen weeks apart.
            </p>
          </>
        ) : moves.length ? (
          <p className="mt-6 text-[1.0625rem] leading-relaxed text-ink-72">
            Your scores have held rather than climbed. That is worth knowing honestly, and it is
            worth saying so in the next three questions.
          </p>
        ) : (
          <p className="mt-6 text-[1.0625rem] leading-relaxed text-ink-72">
            There is no baseline on file to set this against, so these are simply where you are
            now. The writing that follows is the part that matters most anyway.
          </p>
        )}
      </div>
    )
  }

  const said = answers[piece.from]
  if (typeof said !== 'string' || !said.trim()) return null
  return (
    <div>
      <Eyebrow>{piece.frame}</Eyebrow>
      <Said>{said.trim()}</Said>
    </div>
  )
}

/* ------------------------------------------------------------------ results */

function Result({
  spec,
  answers,
  previous,
  welcomeCall,
  preview,
  next,
  firstName = null,
  tierLabel = null,
}: {
  spec: Spec
  answers: Answers
  previous: Record<string, number> | null
  welcomeCall: string | null
  preview: boolean
  next: { href: string; title: string; body: string; label: string } | null
  firstName?: string | null
  tierLabel?: string | null
}) {
  const scores = spineScores(answers as Record<string, unknown>)
  const moves = previous ? movement(previous, scores) : []
  const baseline = spec.slug === 'baseline'

  const priorities = Array.isArray(answers.priorities) ? answers.priorities : []
  const obstacles = Array.isArray(answers.obstacles) ? answers.obstacles : []
  const pain = painFor(obstacles)
  const quotes = testimonialsFor(pain, 2)
  const written = reviewsFor(pain, 1)

  return (
    <Wide>
      {baseline && (firstName || tierLabel) && (
        <p className="mb-4 flex flex-wrap items-center gap-2.5">
          {firstName && <span className="text-[1.0625rem] font-medium">{firstName}</span>}
          {tierLabel && <span className="label rounded-full border border-accent bg-accent-soft px-3 py-1 text-ink">Limitless {tierLabel}</span>}
        </p>
      )}
      <h1 className="font-caption text-[2.75rem] leading-[0.9] font-bold tracking-[-0.01em] uppercase">
        {baseline ? 'Your starting point' : moves.length ? 'What moved' : 'Where you are now'}
      </h1>

      {/* The one thing left to do, up top and kept in view as they read (Henri, 30 Nov 2026). */}
      {baseline && !welcomeCall && next && (
        <div style={{ background: 'linear-gradient(var(--color-accent-soft), var(--color-accent-soft)), var(--color-surface)' }} className="sticky top-3 z-20 mt-6 flex flex-col gap-3 border border-accent p-4 shadow-[0_12px_30px_-18px_rgba(0,0,0,0.35)] sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <p className="font-caption text-[1.25rem] leading-none font-bold uppercase">{next.title}</p>
            <p className="mt-1.5 text-[0.875rem] leading-snug text-ink-72">{next.body}</p>
          </div>
          <a href={next.href} className="shrink-0 bg-ink px-5 py-3 text-center text-[0.875rem] font-medium text-surface transition-opacity hover:opacity-90">
            {next.label}
          </a>
        </div>
      )}
      {!baseline && (
        <p className="mt-5 text-[1.0625rem] leading-relaxed text-ink-72">
          {moves.length
            ? 'Your week one answers, against the ones you have just given.'
            : 'There is no week one on file to compare these against, so these are just where you are.'}
        </p>
      )}

      <Section title={baseline ? 'Where you are' : 'Week one to now'} />
      {moves.length ? <Moved moves={moves} /> : <Levels scores={scores} />}

      {baseline && priorities.length > 0 && (
        <>
          <Section title="What you are here for" />
          <ol className="mt-6 space-y-3.5">
            {priorities.map((priority, index) => (
              <li key={priority} className="flex gap-4">
                <span className="font-caption text-[1.5rem] leading-none font-bold text-ink">
                  {index + 1}
                </span>
                <span className="text-[1.0625rem] leading-snug text-ink-72">{priority}</span>
              </li>
            ))}
          </ol>
        </>
      )}

      {baseline && typeof answers.sharpest === 'string' && (
        <>
          <Section title="Your window" />
          <DayCurve
            sharpest={answers.sharpest as string}
            energised={answers.energised as string}
            drained={answers.drained as string}
          />
          {/* Two windows or one. Somebody whose sharpest and most drained hours
              are the same gets one sentence, not a sentence about "the second"
              with nothing to point at. */}
          {typeof answers.drained === 'string' && answers.drained !== answers.sharpest ? (
            <p className="mt-6 text-[1.0625rem] leading-relaxed text-ink-72">
              Your thinking is sharpest {lower(answers.sharpest)}, and you are most drained{' '}
              {lower(answers.drained)}. Put the work that decides your week in the first of those,
              and stop defending the second.
            </p>
          ) : (
            <p className="mt-6 text-[1.0625rem] leading-relaxed text-ink-72">
              Your thinking is sharpest {lower(answers.sharpest)}. Put the work that decides your
              week there, and guard it before anything else gets to claim it.
            </p>
          )}
        </>
      )}

      {baseline && typeof answers.worth === 'string' && answers.worth.trim() && (
        <>
          <Section title="In your words" />
          <Said>{answers.worth.trim()}</Said>
        </>
      )}

      {!baseline && typeof answers.advice === 'string' && answers.advice.trim() && (
        <>
          <Section title="What you would tell them" />
          <Said>{answers.advice.trim()}</Said>
        </>
      )}

      {baseline && quotes.length > 0 && (
        <>
          <Section title="What others got out of it" />
          <div className="mt-6">
            <Messages messages={quotes} />
          </div>
          {written.map((one) => (
            <figure key={one.quote}>
              <Said>{one.quote}</Said>
              <figcaption className="mt-2.5 pl-5 text-[0.8125rem] text-ink-40">
                {one.who}, {one.where}
              </figcaption>
            </figure>
          ))}
        </>
      )}

      {baseline && welcomeCall && (
        <div className="mt-12 border border-accent bg-accent-soft p-6 sm:p-8">
          <h2 className="font-caption text-[1.75rem] leading-[1] font-bold uppercase">
            Book your welcome call
          </h2>
          <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-72">
            Thirty minutes on where you are starting from and what the sixteen weeks are for.
          </p>
          <a href={welcomeCall} target="_blank" rel="noreferrer" className={`${button} inline-block`}>
            Pick a time
          </a>
        </div>
      )}


      {baseline && !welcomeCall && !next && (
        <div className="mt-12 border border-line p-6 sm:p-8">
          <h2 className="font-caption text-[1.75rem] leading-[1] font-bold uppercase">
            Start chapter one
          </h2>
          <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-72">
            Know Thyself. It is the one everything else is built on.
          </p>
          <a href="/week/1" className={`${button} inline-block`}>
            Open week one
          </a>
        </div>
      )}

      {/*
        * The way back, which the reflection had none of.
        *
        * It ended on the scores with nothing to click, so the last thing a
        * member did on the programme was reach a dead end. Asked over week
        * sixteen it matters more again: this is what lifts the hold and lets
        * them back into the week (Henri, 30 Nov 2026).
        */}
      {!baseline && next && (
        <div className="mt-12 border border-accent bg-accent-soft p-6 sm:p-8">
          <h2 className="font-caption text-[1.75rem] leading-[1] font-bold uppercase">
            {next.title}
          </h2>
          <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-72">{next.body}</p>
          <a href={next.href} className={`${button} inline-block`}>
            {next.label}
          </a>
        </div>
      )}

      <p className="mt-8 text-[0.875rem] leading-relaxed text-ink-40">
        {preview
          ? 'Example answers, so this page can be read without filling it in. Nothing here belongs to anybody and nothing was saved.'
          : 'Saved to your profile. Chris can see it, and so can you, from your dashboard.'}
      </p>
    </Wide>
  )
}

function Moved({ moves }: { moves: Movement[] }) {
  return (
    <ul className="mt-7 space-y-7">
      {moves.map((move) => {
        const up = move.change > 0
        const from = Math.min(move.before, move.after)
        const width = Math.abs(move.change)
        return (
          <li key={move.domain}>
            <div className="flex items-baseline justify-between">
              <span className="text-[1rem] font-medium">{move.domain}</span>
              <span className="font-mono text-[0.875rem] text-ink-56">
                {move.before} <span className="text-ink-20">to</span>{' '}
                <span className="text-ink">{move.after}</span>
                <span className={up ? 'ml-2 text-ink' : 'ml-2 text-ink-40'}>
                  {up ? '+' : ''}
                  {move.change}
                </span>
              </span>
            </div>
            <div className="relative mt-2.5 h-2 w-full bg-ink-5">
              {/* the stretch between the two readings, drawn where it happened */}
              <div
                className={up ? 'absolute h-2 bg-accent' : 'absolute h-2 bg-ink-20'}
                style={{ left: `${from}%`, width: `${Math.max(width, 0.6)}%` }}
              />
              <div
                className="absolute h-2 w-0.5 bg-ink"
                style={{ left: `${move.after}%` }}
                aria-hidden
              />
            </div>
          </li>
        )
      })}
    </ul>
  )
}

function Levels({ scores }: { scores: Record<string, number> }) {
  return (
    <ul className="mt-7 space-y-6">
      {DOMAINS.filter((domain) => domain in scores).map((domain) => (
        <li key={domain}>
          <div className="flex items-baseline justify-between">
            <span className="text-[1rem] font-medium">{domain}</span>
            <span className="font-mono text-[0.875rem] text-ink-56">{scores[domain]}</span>
          </div>
          <div className="mt-2.5 h-2 w-full bg-ink-5">
            <div className="h-2 bg-accent" style={{ width: `${scores[domain]}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

/* ------------------------------------------------------------------- pieces */

const WORKING_MS = 2600

function Working({ baseline }: { baseline: boolean }) {
  const steps = useMemo(
    () =>
      baseline
        ? ['Saving your answers', 'Setting your line', 'Finding what fits', 'Writing it up']
        : ['Saving your answers', 'Finding your baseline', 'Working out the distance', 'Writing it up'],
    [baseline],
  )
  const [at, setAt] = useState(0)
  const ticking = useRef(0)

  useEffect(() => {
    ticking.current = window.setInterval(
      () => setAt((step) => Math.min(step + 1, steps.length - 1)),
      WORKING_MS / steps.length,
    )
    return () => window.clearInterval(ticking.current)
  }, [steps.length])

  return (
    <div>
      <h1 className="font-caption text-[1.75rem] leading-[1] font-bold uppercase">Working it out</h1>
      <div className="mt-6 h-px w-full bg-line">
        <div
          className="h-px bg-accent transition-[width] duration-500 ease-out"
          style={{ width: `${Math.round(((at + 1) / steps.length) * 100)}%` }}
        />
      </div>
      <ol className="mt-8 space-y-4" aria-live="polite">
        {steps.map((step, index) => (
          <li key={step} className="flex items-center gap-3">
            <span
              aria-hidden
              className={`inline-block h-2 w-2 shrink-0 ${
                index < at ? 'bg-ink' : index === at ? 'animate-pulse bg-accent' : 'bg-ink-12'
              }`}
            />
            <span
              className={`text-[0.9375rem] ${
                index < at ? 'text-ink-40' : index === at ? 'text-ink' : 'text-ink-20'
              }`}
            >
              {step}
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

function Progress({ done, total }: { done: number; total: number }) {
  const through = Math.round((done / total) * 100)
  return (
    <div>
      <div className="h-px w-full bg-line">
        <div
          className="h-px bg-accent transition-[width] duration-300 ease-out"
          style={{ width: `${through}%` }}
        />
      </div>
      <p className="mt-2.5 font-mono text-[0.6875rem] tracking-[0.1em] text-ink-40 uppercase">
        {done} of {total}
      </p>
    </div>
  )
}

/**
 * Something the member wrote, quoted back.
 *
 * The page's own face rather than a serif, set grey so it reads as reported
 * speech rather than as the page talking, with a rule down the left and the
 * text held off it. A quote that looks like body copy is not quoted at all.
 */
function Said({ children }: { children: React.ReactNode }) {
  return (
    <blockquote className="mt-6 border-l border-line-strong py-1 pl-5 text-[1.125rem] leading-[1.6] text-ink-56">
      {children}
    </blockquote>
  )
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="font-mono text-[0.6875rem] tracking-[0.12em] text-ink-40 uppercase">{children}</p>
  )
}

function Section({ title }: { title: string }) {
  return (
    <h2 className="mt-14 border-t border-line pt-6 font-mono text-[0.6875rem] tracking-[0.12em] text-ink-40 uppercase">
      {title}
    </h2>
  )
}

/** Lower-cases a time band for use mid-sentence, keeping any am or pm. */
function lower(band: string): string {
  return band.charAt(0).toLowerCase() + band.slice(1)
}

const button =
  'mt-10 bg-ink px-7 py-4 text-[0.9375rem] font-medium text-surface transition-opacity hover:opacity-90 disabled:opacity-25'

function Card({ children, fill, wide }: { children: React.ReactNode; fill?: boolean; wide?: boolean }) {
  return (
    <main className="flex min-h-[100dvh] items-start justify-center bg-bg px-5 py-10 sm:px-6 sm:py-16">
      <div
        className={`w-full border border-line bg-surface p-6 sm:p-10 ${wide ? 'max-w-xl' : 'max-w-lg'} ${
          fill ? 'min-h-[22rem]' : ''
        }`}
      >
        {children}
      </div>
    </main>
  )
}

function Wide({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-[100dvh] items-start justify-center bg-bg px-5 py-10 sm:px-6 sm:py-16">
      <div
        className="w-full max-w-xl border border-line bg-surface p-6 sm:p-10"
        style={{ backgroundImage: "url('/know-thyself/paper.png')", backgroundSize: '256px 256px' }}
      >
        {children}
      </div>
    </main>
  )
}

/**
 * Made-up answers, for looking at a finished result without filling one in.
 *
 * Same purpose as the preview on the printed assessments: a page that can be
 * reviewed, or shown to a cohort, without forty questions first and without
 * writing a fake result to a real profile.
 */
const EXAMPLE: Answers = {
  /* Read as the baseline on the baseline page, and as the week sixteen
     reading on the reflection, where page.tsx supplies the lower start. */
  performance: 83,
  clarity: 67,
  energy: 67,
  resilience: 67,
  alignment: 50,
  fulfilment: 83,
  energised: 'Early morning, 5am to 8am',
  sharpest: 'Mid morning, 8am to 11am',
  drained: 'Afternoon, 2pm to 5pm',
  priorities: [
    'Mental clarity and focus',
    'Handling pressure without it costing me',
    'Time spent the way I would choose',
  ],
  obstacles: ['I overthink until the moment passes', 'I have systems, they just do not stick'],
  pattern:
    'I plan the week properly on a Sunday and by Tuesday afternoon I am back to answering whatever is loudest. Then I work late to catch up on the thing I had actually planned to do, and the week ends with me tired and behind on the one piece of work that mattered.',
  hours: 'Two to four hours',
  worth:
    'It will have been worth it if I stop finishing weeks with the important thing still untouched, and if the people at home get a version of me that is not half gone.',
  insight:
    'That I was treating recovery as the reward for finishing, which meant I never got any, because the work is never finished.',
  win: 'I moved the two hours that decide my week to first thing on a Tuesday and told the team I am not available then. I have kept it for eleven weeks.',
  breakthrough:
    'I used to think being the person who absorbs everything was the job. It was just the version of the job I was willing to do without asking anyone for anything.',
  advice:
    'Do the journal even on the days you think you have nothing to write. Those are the entries I went back and read.',
  valuable: ['The physical journal', 'The drop-in calls', 'The weekly digests'],
  recommend: 9,
}
