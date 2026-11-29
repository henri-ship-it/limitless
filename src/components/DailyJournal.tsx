'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { saveJournalEntry } from '@/app/actions'
import {
  REVIEW_FIELDS,
  SCHEDULE_HOURS,
  type EntryData,
  type ScheduleBlock,
} from '@/content/journal-fields'
import { HUDDLE_QUESTIONS, type Field } from '@/content/entry-fields'
import { VALUES, type CustomExercise } from '@/content/entry-extras'
import { EntryField } from './EntryField'
import { Dictate } from './Dictate'
import { EntryText } from './EntryText'
import { ScheduleGrid } from './ScheduleGrid'
import { Grow } from './Grow'
import { PhotographEntry } from './PhotographEntry'
import { TickIcon } from './icons'

type Props = {
  entry: number
  /** A huddle closes the week, so it reflects instead of planning a day. */
  huddle: boolean
  intro: string[]
  fields: Field[]
  outro: string[]
  link: { label: string; url: string } | null
  awaitingLink: boolean
  initial: EntryData
  /** With no Supabase project the entry is kept on the device instead. */
  persist: 'db' | 'local'
  /**
   * The entry's diagram again, shown at the head of the exercise.
   *
   * Null for almost every entry. Set where the questions are about
   * something drawn, so the member can read it while answering instead of
   * scrolling back to the top of the page.
   */
  artwork?: { src: string; width: number; height: number } | null
  /**
   * An exercise the book draws rather than writes, such as the values grid.
   *
   * Passed in rather than looked up by entry number, because the number means
   * different things in the two journals: entry 29 is Decode Your Values in the
   * Elite book and The Agile Mind in the weekly one, and a lookup here would
   * have put a hundred and sixteen values under the wrong question.
   */
  custom?: CustomExercise | null
}

const SAVE_DELAY = 800

export function DailyJournal({
  entry,
  huddle,
  intro,
  fields,
  outro,
  link,
  awaitingLink,
  initial,
  persist,
  artwork = null,
  custom = null,
}: Props) {
  const storageKey = `limitless:entry:${entry}`
  const [data, setData] = useState<EntryData>(initial)
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle')
  /* What the entry looked like before a photograph filled it in, so there is
     always a way back from a transcription that came out wrong. */
  const [before, setBefore] = useState<EntryData | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const loaded = useRef(false)

  useEffect(() => {
    if (persist === 'local' && !loaded.current) {
      loaded.current = true
      try {
        const stored = window.localStorage.getItem(storageKey)
        if (stored) setData(JSON.parse(stored))
      } catch {
        // A corrupt or blocked store just means starting empty.
      }
    }
  }, [persist, storageKey])

  const save = useCallback(
    (next: EntryData) => {
      setState('saving')
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(async () => {
        if (persist === 'local') {
          try {
            window.localStorage.setItem(storageKey, JSON.stringify(next))
          } catch {
            // Out of quota or blocked. Nothing useful to do here.
          }
        } else {
          await saveJournalEntry(entry, next)
        }
        setState('saved')
      }, SAVE_DELAY)
    },
    [entry, persist, storageKey],
  )

  function update(patch: Partial<EntryData>) {
    setData((current) => {
      const next = { ...current, ...patch }
      save(next)
      return next
    })
  }

  function updateList(key: 'intentions' | 'achievements', i: number, value: string) {
    const list = [...(data[key] ?? [])]
    list[i] = value
    update({ [key]: list } as Partial<EntryData>)
  }

  function setField(path: string, value: string | string[]) {
    update({ fields: { ...(data.fields ?? {}), [path]: value } })
  }

  /**
   * The schedule used to be one line per hour. Anything written back then is
   * read as a run of single hour blocks so nothing is lost.
   */
  const blocks: ScheduleBlock[] =
    data.blocks ??
    Object.entries(data.schedule ?? {})
      .filter(([, label]) => label.trim())
      .map(([hour, label]) => {
        const i = SCHEDULE_HOURS.indexOf(hour as (typeof SCHEDULE_HOURS)[number])
        return { start: i, end: i, label }
      })
      .filter((b) => b.start >= 0)

  return (
    <div className="space-y-px">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-line px-6 py-3 sm:px-10">
        <p className="label">Your entry</p>
        {persist === 'db' ? (
          <PhotographEntry
            entry={entry}
            onFilled={(read) => {
              setBefore(data)
              const next = fromPhoto(data, read)
              setData(next)
              save(next)
            }}
          />
        ) : null}
        <p className="label ml-auto flex items-center gap-1.5">
          {state === 'saving' ? (
            'Saving'
          ) : state === 'saved' ? (
            <>
              <TickIcon className="text-accent" /> Saved
            </>
          ) : persist === 'local' ? (
            'Saved on this device'
          ) : (
            'Saves as you type'
          )}
        </p>
      </div>

      {before ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-accent-soft px-6 py-3 sm:px-10">
          <p className="!mb-0 text-[0.9375rem] text-ink">
            Filled in from your photo. Read it against the page and correct anything that came out
            wrong — it is saved as you go.
          </p>
          <button
            type="button"
            onClick={() => {
              setData(before)
              save(before)
              setBefore(null)
            }}
            className="label ml-auto border border-line-strong px-3 py-1.5 hover:border-ink hover:!text-ink"
          >
            Undo
          </button>
        </div>
      ) : null}

      <div className="grid lg:grid-cols-2">
        <div className="border-b border-line lg:border-r">
          {huddle ? (
            <Panel label="Huddle" meta="The week behind" tight>
              {HUDDLE_QUESTIONS.map((question, i) => (
                <FieldGroup
                  key={i}
                  label={question}
                  plain
                  action={
                    <Dictate
                      label={question}
                      onText={(said) => {
                        const list = [...(data.huddle ?? [])]
                        list[i] = list[i] ? `${list[i]} ${said}` : said
                        update({ huddle: list })
                      }}
                    />
                  }
                >
                  <Grow
                    minRows={3}
                    value={data.huddle?.[i] ?? ''}
                    onChange={(e) => {
                      const list = [...(data.huddle ?? [])]
                      list[i] = e.target.value
                      update({ huddle: list })
                    }}
                    className="w-full border border-line bg-surface px-3 py-2.5 text-[0.9375rem] leading-relaxed outline-none focus:border-ink"
                  />
                </FieldGroup>
              ))}
            </Panel>
          ) : (
            <Panel label="Preview" meta="The day ahead">
              <FieldGroup label="Intentions" meta="Tick them off as you go">
                {[0, 1, 2].map((i) => (
                  <Line
                    key={i}
                    index={i + 1}
                    value={data.intentions?.[i] ?? ''}
                    onChange={(v) => updateList('intentions', i, v)}
                    tick={{
                      checked: Boolean(data.intentionsDone?.[i]),
                      onToggle: () => {
                        const done = [...(data.intentionsDone ?? [])]
                        done[i] = !done[i]
                        update({ intentionsDone: done })
                      },
                    }}
                  />
                ))}
              </FieldGroup>

              <FieldGroup label="Schedule" meta="Drag to block out time">
                <ScheduleGrid blocks={blocks} onChange={(next) => update({ blocks: next })} />
              </FieldGroup>
            </Panel>
          )}
        </div>

        <div>
          <Panel label="Review" meta="The day behind">
            <FieldGroup label="Achievements">
              {[0, 1, 2].map((i) => (
                <Line
                  key={i}
                  index={i + 1}
                  value={data.achievements?.[i] ?? ''}
                  onChange={(v) => updateList('achievements', i, v)}
                  /* Writing one down is the achievement. It ticks itself. */
                  tick={{ checked: Boolean(data.achievements?.[i]?.trim()), readOnly: true }}
                />
              ))}
            </FieldGroup>

            {REVIEW_FIELDS.map((field) => (
              <FieldGroup
                key={field.key}
                label={field.label}
                action={
                  <Dictate
                    label={field.label}
                    onText={(said) => {
                      const current = (data[field.key] as string) ?? ''
                      update({
                        [field.key]: current ? `${current} ${said}` : said,
                      } as Partial<EntryData>)
                    }}
                  />
                }
              >
                <Grow
                  minRows={2}
                  value={(data[field.key] as string) ?? ''}
                  onChange={(e) => update({ [field.key]: e.target.value } as Partial<EntryData>)}
                  className="w-full border border-line bg-surface px-3 py-2 text-[0.9375rem] leading-relaxed outline-none focus:border-ink"
                />
              </FieldGroup>
            ))}
          </Panel>
        </div>
      </div>

      {fields.length || intro.length || custom ? (
        <div className="border-t border-line">
          <Panel label="The exercise">
            {/*
              * One passage, not a list of separate statements.
              *
              * These used to be siblings of everything else in the panel, so
              * the panel's own gap fell between them and four sentences of a
              * single instruction sat as far apart as the instruction sits
              * from the boxes. Grouped here and spaced as paragraphs.
              */}
            {intro.length ? (
              <div className="space-y-4">
                {intro.map((line, i) => (
                  <IntroLine key={i} text={line} />
                ))}
              </div>
            ) : null}

            {/* The same flat ground and multiply blend the artwork is given at
              * the top of the page, so the second showing is the same picture
              * rather than a different treatment of it. */}
            {artwork ? (
              <div className="bg-[#f1f1f1] px-6 py-8">
                <img
                  src={artwork.src}
                  alt=""
                  width={artwork.width}
                  height={artwork.height}
                  loading="lazy"
                  decoding="async"
                  className="mx-auto h-auto w-full max-w-[34rem] object-contain mix-blend-multiply"
                />
              </div>
            ) : null}

            {link ? (
              <a
                href={link.url}
                target="_blank"
                rel="noreferrer"
                className="label !text-white inline-flex bg-ink px-4 py-3 no-underline hover:bg-ink-72"
              >
                {link.label} →
              </a>
            ) : awaitingLink ? (
              <p className="label border border-line bg-ink-3 px-4 py-3">Assessment link to follow</p>
            ) : null}

            {custom ? (
              <>
                {custom.guidance.map((line, i) => (
                  <p key={i} className="text-[0.9375rem] leading-relaxed text-ink-72">
                    <EntryText text={line} />
                  </p>
                ))}
                <ValuePicker
                  selected={data.values ?? []}
                  onToggle={(value) => {
                    const current = new Set(data.values ?? [])
                    if (current.has(value)) current.delete(value)
                    else current.add(value)
                    update({ values: [...current] })
                  }}
                />
                {custom.fieldsIntro ? (
                  <p className="text-[0.9375rem] leading-relaxed text-ink-72">{custom.fieldsIntro}</p>
                ) : null}
                <div className="grid gap-4 sm:grid-cols-2">
                  {custom.fields.map((field, i) => (
                    <FieldGroup key={i} label={field}>
                      <input
                        value={(data.fields?.[`custom.${i}`] as string) ?? ''}
                        onChange={(e) => setField(`custom.${i}`, e.target.value)}
                        className="w-full border border-line bg-surface px-3 py-2.5 text-[0.9375rem] outline-none focus:border-ink"
                      />
                    </FieldGroup>
                  ))}
                </div>
              </>
            ) : (
              fields.map((field, i) => (
                <EntryField
                  key={i}
                  field={field}
                  path={String(i)}
                  values={data.fields ?? {}}
                  onChange={setField}
                />
              ))
            )}

            {outro.map((line, i) => (
              <p key={i} className="text-[0.8125rem] leading-relaxed text-ink-56">
                {line}
              </p>
            ))}
          </Panel>
        </div>
      ) : null}
    </div>
  )
}

/**
 * A line of the instruction above an exercise.
 *
 * A line that opens "1." or "2." is a step rather than a paragraph, so the
 * number is set in a gutter of its own and the sentence runs as a block
 * beside it. Written as a flex row rather than a text indent so a step that
 * wraps lines up under its own first word instead of back under the number.
 */
function IntroLine({ text }: { text: string }) {
  const step = /^(\d+)\.\s+([\s\S]*)$/.exec(text)
  if (!step) {
    return (
      <p className="text-[0.9375rem] leading-relaxed text-ink-72">
        <EntryText text={text} />
      </p>
    )
  }
  return (
    <p className="flex gap-2.5 text-[0.9375rem] leading-relaxed text-ink-72">
      <span className="shrink-0 tabular-nums">{step[1]}.</span>
      <span>
        <EntryText text={step[2]} />
      </span>
    </p>
  )
}

function Panel({
  label,
  meta,
  tight,
  children,
}: {
  label: string
  meta?: string
  /**
   * Closer spacing between the blocks.
   *
   * The default gap is set for a panel of mixed things: a heading, a row of
   * lines, a grid. The huddle is three of the same block one after another,
   * and at that gap the three questions read as three separate exercises
   * rather than one reflection with three parts. Still wider than the gap
   * between a question and its own box, so a block still holds together.
   */
  tight?: boolean
  children: React.ReactNode
}) {
  return (
    <div className="px-6 py-8 sm:px-10">
      <div className="mb-6 flex items-baseline justify-between">
        <p className="label">{label}</p>
        {meta ? <p className="label">{meta}</p> : null}
      </div>
      <div className={tight ? 'space-y-6' : 'space-y-9'}>{children}</div>
    </div>
  )
}

function FieldGroup({
  label,
  meta,
  plain,
  action,
  children,
}: {
  label: string
  meta?: string
  plain?: boolean
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div>
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <p className={plain ? 'text-[0.9375rem] leading-relaxed text-ink' : 'label'}>{label}</p>
        {action ?? (meta ? <p className="label shrink-0">{meta}</p> : null)}
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  )
}

function Line({
  index,
  value,
  onChange,
  tick,
}: {
  index: number
  value: string
  onChange: (value: string) => void
  tick?: { checked: boolean; onToggle?: () => void; readOnly?: boolean }
}) {
  // Only something you tick off yourself reads as crossed out. An achievement
  // ticks itself as you write it, which is not the same gesture.
  const struck = Boolean(tick?.checked && !tick.readOnly)
  const box = tick ? (
    <span
      aria-hidden
      className={`flex h-[1.125rem] w-[1.125rem] shrink-0 items-center justify-center rounded-[3px] border ${
        tick.checked
          ? 'border-accent bg-accent text-ink'
          : 'border-line-strong bg-surface text-transparent'
      }`}
    >
      <TickIcon />
    </span>
  ) : null

  return (
    <div className="flex items-center gap-3 border-b border-line">
      <span className="label w-4 shrink-0">{index}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full bg-transparent py-2 text-[0.9375rem] outline-none ${
          struck ? 'text-ink-40 line-through' : ''
        }`}
      />
      {tick && !tick.readOnly ? (
        <button
          type="button"
          onClick={tick.onToggle}
          aria-pressed={tick.checked}
          aria-label={`Mark intention ${index} done`}
          className="shrink-0 py-2"
        >
          {box}
        </button>
      ) : (
        box
      )}
    </div>
  )
}

function ValuePicker({
  selected,
  onToggle,
}: {
  selected: string[]
  onToggle: (value: string) => void
}) {
  const chosen = new Set(selected)

  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between">
        <p className="label">Select as many as you like</p>
        <p className="label">{chosen.size} selected</p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {VALUES.map((value) => {
          const on = chosen.has(value)
          return (
            <button
              key={value}
              type="button"
              onClick={() => onToggle(value)}
              aria-pressed={on}
              className={`pill !normal-case transition-colors ${
                on
                  ? '!border-accent !bg-accent-soft !text-ink'
                  : 'hover:!border-line-strong hover:!text-ink'
              }`}
            >
              {value}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/**
 * Folds a transcription into the entry.
 *
 * Only what was actually read is written: a field the photograph did not
 * produce keeps whatever was already there, so photographing one page of a
 * spread does not wipe the other. Everything is reversible from the Undo above.
 */
function fromPhoto(current: EntryData, read: Record<string, unknown>): EntryData {
  const next: EntryData = { ...current }
  const words = (value: unknown) => (typeof value === 'string' ? value.trim() : '')
  const lines = (value: unknown) =>
    Array.isArray(value) ? value.map(words).filter((v, i, all) => v || i < all.length - 1) : null

  for (const key of ['intentions', 'achievements', 'huddle', 'values'] as const) {
    const list = lines(read[key])
    if (list?.length) next[key] = list
  }

  for (const key of ['win', 'mind', 'grateful'] as const) {
    const said = words(read[key])
    if (said) next[key] = said
  }

  if (Array.isArray(read.blocks) && read.blocks.length) {
    next.blocks = read.blocks as ScheduleBlock[]
  }

  if (read.fields && typeof read.fields === 'object') {
    const held: Record<string, string | string[]> = { ...(current.fields ?? {}) }
    for (const [key, value] of Object.entries(read.fields as Record<string, unknown>)) {
      const list = lines(value)
      if (Array.isArray(value) && list?.length) held[key] = list
      else if (words(value)) held[key] = words(value)
    }
    next.fields = held
  }

  return next
}
