/**
 * Supabase is optional in development so the interface can be reviewed before
 * the project exists. With no credentials the app runs in preview mode: no
 * sign-in, a stub Core member, and no saved progress.
 */
export const supabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
)

/**
 * Pins the cohort to a given week so week pages can be checked before the
 * programme starts. Development only, ignored in production.
 */
export const previewWeek =
  process.env.NODE_ENV === 'production' || !process.env.PREVIEW_WEEK
    ? null
    : Number(process.env.PREVIEW_WEEK)

export const previewTier =
  process.env.PREVIEW_TIER === 'elite'
    ? 'elite'
    : process.env.PREVIEW_TIER === 'pro'
      ? 'pro'
      : 'core'

/**
 * Opens every week regardless of the release schedule.
 *
 * For reviewing the programme before it runs, and ignored in production however
 * it is set. It applies to everyone who signs in rather than to whoever turned
 * it on, so a flag left behind in an environment would hand the whole sixteen
 * weeks to the cohort on day one. Not a thing to leave to memory.
 */
export const unlockAllWeeks =
  process.env.NODE_ENV !== 'production' && process.env.UNLOCK_ALL_WEEKS === 'true'

/**
 * PREVIEW ONLY. Makes the preview build's stub member a fresh Core 5.0 buyer:
 * evergreen, no start date, no digest hour, not onboarded, so the baseline and
 * start-date onboarding can be walked on a Vercel preview (Henri, 30 Nov 2026).
 *
 * Read only when Supabase is not configured, so it can never change anything
 * for a real member. What the visitor "saves" lives in the cookies below and
 * never reaches a database.
 */
export const previewEnrolment: 'cohort' | 'evergreen' =
  !supabaseConfigured && process.env.PREVIEW_ENROLMENT === 'evergreen' ? 'evergreen' : 'cohort'

/** PREVIEW ONLY. Cookie names for the faked onboarding saves. */
export const PREVIEW_BASELINE_COOKIE = 'preview_baseline'
export const PREVIEW_START_COOKIE = 'preview_start'
export const PREVIEW_TOURED_COOKIE = 'preview_toured'
