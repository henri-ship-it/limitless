'use server'

import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { PREVIEW_START_COOKIE, previewEnrolment, supabaseConfigured } from '@/lib/env'
import { DIGEST_SLOTS } from '@/lib/start-date'

/**
 * Saves the start date, digest hour and time zone, then asks the site to queue
 * the first digest in Kit if it is already due. The site's daily job queues
 * everyone else at the right moment.
 */
export async function chooseStart(date: string, hour: number, timeZone: string): Promise<{ error: string } | void> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: 'Pick a start date.' }
  if (!supabaseConfigured) {
    /* PREVIEW ONLY (PREVIEW_ENROLMENT=evergreen): "saves" to a cookie so the
       confirmation can be seen. No database, no Kit. */
    if (previewEnrolment === 'evergreen' && (DIGEST_SLOTS as readonly number[]).includes(hour)) {
      ;(await cookies()).set(PREVIEW_START_COOKIE, JSON.stringify({ date, hour, tz: timeZone }), {
        path: '/',
        maxAge: 60 * 60 * 24 * 30,
        sameSite: 'lax',
      })
    }
    redirect('/onboarding')
  }

  const supabase = await createClient()
  const { error } = await supabase.rpc('start_programme', { starts_on: date, send_hour: hour, tz: timeZone })
  if (error) return { error: error.message.replace(/^.*?exception:?\s*/i, '') }

  /* The site enrols anyone whose first digest is due within two days; it skips
     everyone else, so calling it every time is safe. */
  {
    const url = process.env.SITE_DIGEST_ENROL_URL
    const secret = process.env.DIGEST_ENROL_SECRET
    if (url && secret) {
      try {
        await fetch(url, { method: 'POST', headers: { authorization: `Bearer ${secret}` }, cache: 'no-store' })
      } catch (problem) {
        console.error('Could not queue the first digest', problem)
      }
    }
  }

  revalidatePath('/', 'layout')
  redirect('/onboarding')
}
