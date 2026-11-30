import { NextResponse, type NextRequest } from 'next/server'
import { PREVIEW_BASELINE_COOKIE, PREVIEW_START_COOKIE, PREVIEW_TOURED_COOKIE, previewEnrolment } from '@/lib/env'

/**
 * PREVIEW ONLY (PREVIEW_ENROLMENT=evergreen, no Supabase). Shortcuts for
 * walking Core onboarding on a preview build (Henri, 30 Nov 2026):
 *
 *   ?step=skip-baseline  marks the baseline done and opens /onboarding
 *   ?step=reset          forgets the baseline and start date, back to the start
 *
 * Only touches the visitor's own preview cookies. A 404 everywhere else,
 * including every deployment with Supabase configured.
 */
export const dynamic = 'force-dynamic'

export function GET(request: NextRequest) {
  if (previewEnrolment !== 'evergreen') return new NextResponse(null, { status: 404 })

  const step = request.nextUrl.searchParams.get('step')
  if (step === 'skip-baseline') {
    const response = NextResponse.redirect(new URL('/onboarding', request.url))
    response.cookies.set(PREVIEW_BASELINE_COOKIE, '1', { path: '/', maxAge: 60 * 60 * 24 * 30, sameSite: 'lax' })
    return response
  }
  if (step === 'reset') {
    const response = NextResponse.redirect(new URL('/journey/baseline', request.url))
    response.cookies.delete(PREVIEW_BASELINE_COOKIE)
    response.cookies.delete(PREVIEW_START_COOKIE)
    response.cookies.delete(PREVIEW_TOURED_COOKIE)
    return response
  }
  return new NextResponse(null, { status: 404 })
}
