'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

import { Journey } from '@/app/journey/[slug]/Journey'
import type { Journey as Spec } from '@/content/journey'

/**
 * The closing reflection, over the top of week sixteen.
 *
 * It used to be a button that left the platform for a page of its own, which
 * made the last thing on the programme feel like an errand run somewhere else.
 * This keeps the member where they are: the week is behind the glass, out of
 * focus and out of reach, and the only thing to do is the thing being asked.
 *
 * Portalled to the body rather than rendered in place, so no ancestor's
 * stacking or overflow can trap it and the page's own main is not nesting
 * another one.
 *
 * There is deliberately no way to shut it. The week behind is held back by the
 * server anyway, so a close button would only hand somebody an empty page and
 * the feeling of having been bounced.
 */
export function ReflectionModal({
  spec,
  firstName,
  previous,
  tierLabel,
  next,
}: {
  spec: Spec
  firstName: string | null
  previous: Record<string, number> | null
  tierLabel: string | null
  next: { href: string; title: string; body: string; label: string }
}) {
  const [ready, setReady] = useState(false)

  useEffect(() => setReady(true), [])

  /* The page behind must not scroll under it. Restored on the way out so a
     client navigation does not leave the body locked. */
  useEffect(() => {
    const body = document.body
    const held = body.style.overflow
    body.style.overflow = 'hidden'
    return () => {
      body.style.overflow = held
    }
  }, [])

  if (!ready) return null

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Your closing reflection"
      className="reflection-dialog fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-bg/75 px-4 py-8 backdrop-blur-md sm:px-6 sm:py-12"
    >
      <div
        className="mx-auto w-full max-w-xl border border-line bg-surface p-6 shadow-[0_40px_80px_-40px_rgba(0,0,0,0.5)] sm:p-10"
        style={{ backgroundImage: "url('/know-thyself/paper.png')", backgroundSize: '256px 256px' }}
      >
        <Journey
          spec={spec}
          firstName={firstName}
          welcomeCall={null}
          previous={previous}
          tierLabel={tierLabel}
          next={next}
        />
      </div>
    </div>,
    document.body,
  )
}
