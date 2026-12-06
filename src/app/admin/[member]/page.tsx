import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Shell } from '@/components/Shell'
import { PageHeader } from '@/components/PageHeader'
import { Section } from '@/components/Section'
import { getMemberDetail, readable, requireAdmin, since } from '@/lib/admin'
import { resolveEntry } from '@/lib/entry'
import { getWeek } from '@/content/programme'
import { HUDDLE_QUESTIONS } from '@/content/entry-fields'
import { SITE } from '@/content/site'
import type { EntryData } from '@/content/journal-fields'
import {
  BehaviouralStyle,
  Baseline,
  PreAssessment,
  type AssessmentData,
} from '@/components/admin/Assessments'
import { WriteBlueprint } from '@/components/admin/WriteBlueprint'
import { MemberTabs } from '@/components/admin/MemberTabs'
import { Conversations } from '@/components/admin/Conversations'
import { ChatLines } from '@/components/admin/ChatLines'
import { EntryList } from '@/components/admin/EntryList'
import { TheirBlueprint } from '@/components/admin/TheirBlueprint'
import { ClosingReflection, CheckIns, type Pulses, type Reflection } from '@/components/admin/TheirFeedback'
import { BLUEPRINT_SLOT } from '@/content/blueprint'
import { describeSeason, monthFacts, readMonth, readYear } from '@/lib/year'
import { AltEmail } from '@/components/admin/AltEmail'
import { DraftMessage } from '@/components/admin/DraftMessage'
import { MemberContact } from '@/components/admin/MemberContact'
import { BackToMembers } from '@/components/admin/BackToMembers'

export const metadata = { title: 'Member · Limitless' }

export default async function MemberPage({ params }: { params: Promise<{ member: string }> }) {
  const admin = await requireAdmin()
  if (!admin) notFound()

  const { member: id } = await params
  const detail = await getMemberDetail(id)
  if (!detail) notFound()

  const {
    profile,
    weeksComplete,
    entries,
    totalUnits,
    unitName,
    time,
    secondsSpent,
    arrivals,
    conversations,
    chat,
  } = detail
  const name = profile.first_name ?? profile.email.split('@')[0]
  const assessment = (profile.assessment ?? {}) as AssessmentData

  return (
    <Shell>
      <PageHeader
        eyebrow="Admin only"
        title={name}
        under={
          <MemberContact email={profile.email} phone={profile.phone} memberId={profile.id} />
        }
        pills={
          <>
            <span className="tier-tag" data-tier={profile.tier}>
              {profile.tier}
            </span>
            <span className="pill">{readable(secondsSpent)} on the platform</span>
            <span className="pill">Last seen {since(profile.last_seen_at)}</span>
            <span className="pill">
              {weeksComplete.length}/{totalUnits} {unitName}
            </span>
            <span className="pill">{entries.length} entries</span>
            {profile.personalised_nudges ? null : <span className="pill">Nudges off</span>}
          </>
        }
      />

      <BackToMembers name={name} />

      <Section label="Other address">
        <AltEmail memberId={profile.id} current={profile.alt_email} />
      </Section>

      <Section label="Draft a message">
        <DraftMessage
          memberId={profile.id}
          name={name}
          email={profile.email}
          phone={profile.phone}
        />
      </Section>

      <Section label="Their record">
        <MemberTabs
          tabs={[
            {
              key: 'written',
              label: 'What they have written',
              note: entries.length ? String(entries.length) : undefined,
              panel: <Written entries={entries} />,
            },
            {
              key: 'style',
              label: 'Behavioural style',
              panel: <BehaviouralStyle filled={assessment.scorecard} />,
            },
            {
              key: 'told',
              label: 'What they told us',
              panel: (
                <>
                  <Baseline filled={assessment.baseline} />
                  <PreAssessment filled={assessment.preAssessment} />
                  <TheirBlueprint
                    filled={(profile.assessment as Record<string, unknown>)?.[BLUEPRINT_SLOT]}
                    tier={profile.tier}
                  />
                  <WriteBlueprint memberId={profile.id} tier={profile.tier} />
                </>
              ),
            },
            {
              key: 'chat',
              label: 'Group chat',
              note: chat.length ? String(chat.length) : undefined,
              panel: <ChatLines name={name} lines={chat} />,
            },
            {
              key: 'calls',
              label: 'Calls',
              note: conversations.length ? String(conversations.length) : undefined,
              panel: (
                <Conversations memberId={profile.id} name={name} conversations={conversations} />
              ),
            },
            {
              key: 'activity',
              label: 'Activity',
              panel: <Activity arrivals={arrivals} time={time} />,
            },
          ]}
        />
      </Section>

      {/*
        * Deliberately not a seventh tab. The record's tabs are the evidence of
        * somebody working; this is them talking back about the programme, and
        * it is usually what an admin came to this page to find.
        */}
      <Section label="What they say about it">
        <p className="label !mb-4">The closing reflection</p>
        <ClosingReflection
          filled={assessment.reflection as Reflection | undefined}
          baseline={assessment.baseline as Reflection | undefined}
        />

        <p className="label !mt-10 !mb-4">Module check-ins</p>
        <CheckIns pulse={assessment.pulse as Pulses | undefined} elite={profile.tier === 'elite'} />
      </Section>

      <div className="px-6 py-8 sm:px-10">
        <Link href="/admin" className="label hover:!text-ink">
          ← All members
        </Link>
      </div>
    </Shell>
  )
}

type Detail = NonNullable<Awaited<ReturnType<typeof getMemberDetail>>>

/**
 * Everything they have put in the digital journal, newest first.
 *
 * The answers are rendered here rather than in the list, so the one place that
 * knows how to read an entry stays on the server and the list only has to know
 * how to open and shut.
 */
function Written({ entries }: { entries: Detail['entries'] }) {
  if (!entries.length) {
    return (
      <p className="!mb-0 text-[0.9375rem] !text-ink-56">
        Nothing in the digital journal. Plenty of people write in the printed one instead, so this
        is not the same as not doing the work.
      </p>
    )
  }

  const items = [...entries]
    .sort((a, b) => b.n - a.n)
    .map((row) => {
      const entry = resolveEntry(row.n)
      return {
        n: row.n,
        week: getWeek(row.week) ? row.week : 0,
        title: entry?.title ?? `Entry ${row.n}`,
        when: since(row.updatedAt),
        body: <Answers entry={entry} data={row.data as EntryData} />,
      }
    })

  return <EntryList items={items} />
}

/** Where they came from and where the time went. */
function Activity({ arrivals, time }: { arrivals: Detail['arrivals']; time: Detail['time'] }) {
  if (!arrivals.length && !time.length) {
    return (
      <div>
        <p className="!mb-3 text-[0.9375rem] !text-ink-56">
          Nothing recorded yet. Two things fill this in as the programme runs.
        </p>
        <ul className="!mb-0 !text-ink-56 text-[0.9375rem]">
          <li>
            <span className="!text-ink">Where their time goes</span> — which pages they actually
            read, counted only while the tab is in front. It starts from their next visit.
          </li>
          <li>
            <span className="!text-ink">How they arrived</span> — this needs the links in a digest
            to carry <code>?from=digest</code> on the end. Without that tag there is no way to tell
            a click from a bookmark, so it stays empty.
          </li>
        </ul>
      </div>
    )
  }

  return (
    <div>
      {arrivals.length ? (
        <>
          <p className="label !mb-3 !text-ink">How they arrived</p>
          <dl className="!mb-8">
            {arrivals.map((row, i) => (
              <div
                key={i}
                className="grid gap-1 border-t border-line py-2.5 sm:grid-cols-[8rem_1fr_auto] sm:gap-5"
              >
                <dt className="label !text-ink">{row.source}</dt>
                <dd className="font-mono text-[0.8125rem] text-ink-72">{row.path}</dd>
                <dd className="label !text-ink-40">{since(row.at)}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : null}

      {time.length ? (
        <>
          <p className="label !mb-3 !text-ink">Where their time goes</p>
          <dl className="!mb-0">
            {time.slice(0, 12).map((row) => (
              <div
                key={row.path}
                className="grid gap-1 border-t border-line py-2.5 sm:grid-cols-[1fr_auto] sm:gap-5"
              >
                <dt className="font-mono text-[0.8125rem] text-ink-72">{row.path}</dt>
                <dd className="label !text-ink">{readable(row.seconds)}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 !mb-0 !text-ink-56 text-[0.8125rem]">
            Counted only while the tab was in front, and never more than ten minutes in one go, so a
            page left open overnight does not read as a night of study.
          </p>
        </>
      ) : null}
    </div>
  )
}

/** Shows only what they actually filled in, labelled by what was asked. */
function Answers({
  entry,
  data,
}: {
  entry: ReturnType<typeof resolveEntry>
  data: EntryData
}) {
  const rows: { label: string; value: string }[] = []

  const intentions = (data.intentions ?? []).filter(Boolean)
  if (intentions.length) {
    rows.push({
      label: 'Intentions',
      value: intentions
        .map((t, i) => `${data.intentionsDone?.[i] ? '✓' : '·'} ${t}`)
        .join('\n'),
    })
  }

  for (const block of data.blocks ?? []) {
    if (block.label) rows.push({ label: 'Scheduled', value: block.label })
  }

  const achievements = (data.achievements ?? []).filter(Boolean)
  if (achievements.length) rows.push({ label: 'Achievements', value: achievements.join('\n') })

  for (const [key, label] of [
    ['win', 'One win'],
    ['mind', 'On their mind'],
    ['grateful', 'Grateful for'],
  ] as const) {
    if (data[key]) rows.push({ label, value: data[key] as string })
  }

  ;(data.huddle ?? []).forEach((answer, i) => {
    if (answer) rows.push({ label: HUDDLE_QUESTIONS[i] ?? 'Huddle', value: answer })
  })

  if (data.values?.length) rows.push({ label: 'Values chosen', value: data.values.join(', ') })

  for (const [key, value] of Object.entries(data.fields ?? {})) {
    if (!value) continue
    const index = Number(key)
    const field = Number.isInteger(index) ? entry?.fields[index] : undefined
    const label =
      field && field.kind !== 'note' && field.kind !== 'group' ? field.label : 'Answer'

    /*
     * The two worksheets of week fifteen hold a plan rather than a sentence,
     * and printed as stored they are a line of JSON or a wall of digits. Read
     * out here instead, because this page exists to be read.
     */
    if (field?.kind === 'year' && Array.isArray(value)) {
      const { from, seasons } = readYear(value)
      if (!seasons.length) continue
      rows.push({
        label,
        value: [...seasons]
          .sort((a, b) => a.start - b.start)
          .map((s) => `${s.row === 'work' ? 'Work' : 'Wellbeing'}: ${describeSeason(s, from)}`)
          .join('\n'),
      })
      continue
    }

    if (field?.kind === 'month' && Array.isArray(value)) {
      const { from, notes } = readMonth(value)
      const facts = monthFacts(from)
      const written = notes
        .map((note, cell) => ({ note: note?.trim() ?? '', date: facts ? cell - facts.offset + 1 : 0 }))
        .filter((d) => d.note && d.date >= 1 && (!facts || d.date <= facts.length))
      if (!written.length) continue
      rows.push({
        label: facts ? `${label}, ${facts.name}` : label,
        value: written.map((d) => `${d.date}: ${d.note}`).join('\n'),
      })
      continue
    }

    rows.push({ label, value: Array.isArray(value) ? value.filter(Boolean).join('\n') : value })
  }

  if (!rows.length) return <p className="!mb-0 !text-ink-40 text-[0.875rem]">Opened, not filled in.</p>

  return (
    <dl className="!mb-0">
      {rows.map((row, i) => (
        <div key={i} className="grid gap-1 border-t border-line py-3 sm:grid-cols-[14rem_1fr] sm:gap-5">
          <dt className="label !text-ink-56 pt-0.5">{row.label}</dt>
          <dd className="text-[0.9375rem] leading-relaxed whitespace-pre-line text-ink">
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}
