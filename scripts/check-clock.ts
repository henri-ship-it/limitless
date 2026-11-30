/**
 * The programme clock, now that it is a member's rather than the cohort's.
 *
 * Worth holding down because the two cases pull in opposite directions. A
 * cohort starts on a Monday and a member starting on a Wednesday must not be
 * snapped back to one, or their second week opens five days in. And a member
 * who has paid without choosing a date must not inherit the cohort's, or they
 * are handed sixteen weeks that started months ago.
 *
 * The flags are cleared before the module is read, since both of them short
 * circuit the answers this checks and either may be set in a local env file.
 */
process.env.UNLOCK_ALL_WEEKS = ''
delete process.env.PREVIEW_WEEK

async function main() {
const {
  COHORT_CLOCK,
  clockFor,
  currentWeek,
  entryForToday,
  isUnlocked,
  unlockedThrough,
  weekReleaseDate,
  weekStartDate,
} = await import('../src/lib/cohort')
const { weeks } = await import('../src/content/programme')

let failures = 0

function is(label: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  if (!ok) {
    failures += 1
    console.error(`✗ ${label}: got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`)
  } else {
    console.log(`✓ ${label}`)
  }
}

const day = (d: Date) => d.toISOString().slice(0, 10)
const at = (d: Date) => d.toISOString().slice(0, 16) + 'Z'

// ---- the cohort, which must not have moved ----

is('the cohort starts on a Monday', new Date(`${COHORT_CLOCK.start}T00:00:00Z`).getUTCDay(), 1)
is('week 1 starts on the cohort date', day(weekStartDate(1)), COHORT_CLOCK.start)
is('week 2 is seven days later', day(weekStartDate(2)), '2026-09-07')
is('week 16 is fifteen weeks later', day(weekStartDate(16)), '2026-12-14')

// 16:00 UK the day before, which is 15:00 UTC in summer and 16:00 in winter.
is('week 1 opens at 16:00 BST', at(weekReleaseDate(1)), '2026-08-30T15:00Z')
is('week 9 opens at 16:00 GMT', at(weekReleaseDate(9)), '2026-10-25T16:00Z')

// ---- a member on their own clock ----

const wednesday = clockFor({ programmeStartDate: '2027-03-10', digestSendHour: null })

is('their week 1 is their own day', day(weekStartDate(1, wednesday)), '2027-03-10')
is('their week 2 is the next Wednesday', day(weekStartDate(2, wednesday)), '2027-03-17')
is('no snapping back to a Monday', weekStartDate(1, wednesday).getUTCDay(), 3)
is('their chapter opens the evening before', at(weekReleaseDate(1, wednesday)), '2027-03-09T16:00Z')

const earlyBird = clockFor({ programmeStartDate: '2027-03-10', digestSendHour: 7 })
is('an hour of their choosing', at(weekReleaseDate(1, earlyBird)), '2027-03-09T07:00Z')

// ---- a member who has not chosen ----

const unstarted = clockFor({ programmeStartDate: null, digestSendHour: null })
const nobody = { start: null, releaseHour: 16 }

is('a cohort member falls back to the cohort', unstarted.start, COHORT_CLOCK.start)
is('no start date, no week', currentWeek(new Date(), nobody), 0)
is('no start date, nothing open', unlockedThrough(new Date(), false, nobody), 0)
is('not even week one', isUnlocked(1, false, new Date(), nobody), false)
is('an admin still gets a look', unlockedThrough(new Date(), true, nobody), 1)

// ---- where they are within a week ----

const midweek = new Date('2027-03-12T09:00:00Z') // the Friday of their week 1
is('three days in is the third entry', entryForToday(1, midweek, wednesday), 3)
is('before it begins, the first', entryForToday(1, new Date('2027-03-01'), wednesday), 1)
is('long after, the last', entryForToday(1, new Date('2027-06-01'), wednesday), 7)

// ---- week 1 is open from the day the platform goes live ----

const soon = clockFor({ programmeStartDate: '2099-01-05', digestSendHour: null })
is('a start date ahead still opens week 1', unlockedThrough(new Date(), false, soon), 1)
is('and nothing past it', isUnlocked(2, false, new Date(), soon), false)

// ---- 5.0: a member's own date, released on the day itself (29 Nov 2026) ----

const evergreenNone = clockFor({ enrolment: 'evergreen', cohort: '5.0', programmeStartDate: null, digestSendHour: null })
is('evergreen with no date has nothing open', unlockedThrough(new Date('2027-01-10T12:00:00Z'), false, evergreenNone), 0)

const proUnscheduled = clockFor({ enrolment: 'cohort', cohort: '5.0', programmeStartDate: null, digestSendHour: null })
is('5.0 Pro before the cohort is scheduled has nothing open', unlockedThrough(new Date('2027-01-10T12:00:00Z'), false, proUnscheduled), 0)

const fromThursday = clockFor({ enrolment: 'evergreen', cohort: '5.0', programmeStartDate: '2027-01-14', digestSendHour: 7 })
is('the day before their start, nothing', unlockedThrough(new Date('2027-01-13T20:00:00Z'), false, fromThursday), 0)
is('their start day, before 7am UK, nothing', unlockedThrough(new Date('2027-01-14T06:30:00Z'), false, fromThursday), 0)
is('their start day, from 7am UK, week 1', unlockedThrough(new Date('2027-01-14T07:00:00Z'), false, fromThursday), 1)
is('six days in, still week 1', unlockedThrough(new Date('2027-01-20T18:00:00Z'), false, fromThursday), 1)
is('seven days on at 7am, week 2', unlockedThrough(new Date('2027-01-21T07:00:00Z'), false, fromThursday), 2)

const summer = clockFor({ enrolment: 'evergreen', cohort: '5.0', programmeStartDate: '2027-06-03', digestSendHour: 12 })
is('in BST, noon UK is 11:00 UTC', weekReleaseDate(1, summer).toISOString(), '2027-06-03T11:00:00.000Z')

const newYork = clockFor({ enrolment: 'evergreen', cohort: '5.0', programmeStartDate: '2027-01-14', digestSendHour: 7, timeZone: 'America/New_York' })
is('7am in New York is 12:00 UTC in January', weekReleaseDate(1, newYork).toISOString(), '2027-01-14T12:00:00.000Z')
const sydney = clockFor({ enrolment: 'evergreen', cohort: '5.0', programmeStartDate: '2027-01-14', digestSendHour: 18, timeZone: 'Australia/Sydney' })
is('6pm in Sydney is 07:00 UTC in January', weekReleaseDate(1, sydney).toISOString(), '2027-01-14T07:00:00.000Z')
const acrossChange = clockFor({ enrolment: 'evergreen', cohort: '5.0', programmeStartDate: '2027-03-25', digestSendHour: 7, timeZone: 'Europe/London' })
is('week 2 after the clocks go forward still opens at 7am UK', weekReleaseDate(2, acrossChange).toISOString(), '2027-04-01T06:00:00.000Z')

const fourOh = clockFor({ cohort: '4.0', programmeStartDate: null, digestSendHour: null })
is('4.0 keeps the cohort date', fourOh.start, COHORT_CLOCK.start)
is('4.0 keeps the Sunday-before release', Boolean(fourOh.onStartDay), false)

/*
 * What the people running it may read.
 *
 * The member half is the half that matters: this must never hand a member a
 * week early, so it is asserted on every week of the programme rather than on
 * a couple of them. The admin half reaches the end of the module, which is how
 * the closing reflection on week sixteen can be walked before a cohort gets
 * there, and no further.
 */
const partWayThrough = (week: number) =>
  new Date(weekStartDate(week, COHORT_CLOCK).getTime() + 2 * 24 * 60 * 60 * 1000)

let memberEarly = 0
for (const week of weeks) {
  if (unlockedThrough(partWayThrough(week.number), false, COHORT_CLOCK) !== week.number) memberEarly += 1
}
is('a member sees their own week and no more, every week', memberEarly, 0)

is('admins read to the end of module 1 from week 1', unlockedThrough(partWayThrough(1), true, COHORT_CLOCK), 4)
is('and still a week past the end of it', unlockedThrough(partWayThrough(4), true, COHORT_CLOCK), 5)
is('module 4 opens whole, so the reflection can be walked', unlockedThrough(partWayThrough(13), true, COHORT_CLOCK), 16)
is('and never past the end of the programme', unlockedThrough(partWayThrough(16), true, COHORT_CLOCK), weeks.length)

if (failures) {
  console.error(`\n${failures} failed`)
  process.exit(1)
}
console.log('\nclock holds')
}

// Wrapped, because the import has to happen after the flags above are cleared
// and this file is transformed to CommonJS, where top level await is not a
// thing.
void main()
