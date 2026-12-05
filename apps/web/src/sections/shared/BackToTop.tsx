'use client'

import { useEffect, useRef } from 'react'
import { subscribe } from '@/motion'
import { glideTo } from '@/lib/glide'

/**
 * Back to the top of the page, in the bottom-right corner of every page.
 *
 * It appears once the visitor is a screen and a half down — before that the
 * top is a flick away and a button for it is clutter — and goes again on the
 * way back up. Whether it shows is read on the shared scroll broker, not a
 * listener of its own (see `motion/ScrollBroker.ts`).
 *
 * The way up is the same glide that carries a visitor down to a journey's
 * dates, at the office's pace (Settings → Motion); under reduced motion it is
 * a jump. From the keyboard, focus goes to the top of the page with it, so the
 * reader is where the screen is rather than on a button that has just gone.
 */
export function BackToTop() {
  const ref = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    return subscribe<boolean>(
      el,
      (_, frame) => frame.scrollY > frame.vh * 1.5,
      (node, shown) => {
        node.toggleAttribute('data-shown', shown)
      },
    )
  }, [])

  return (
    <button
      ref={ref}
      type="button"
      className="lp-to-top"
      aria-label="Back to top"
      title="Back to top"
      onClick={(e) => {
        /* Only for a keyboard: after a click, focus moving to the skip link
           would bring it into view for someone who never asked for it. */
        const keyboard = e.currentTarget.matches(':focus-visible')
        glideTo(document.documentElement, {
          offset: 0,
          onDone: () => {
            if (keyboard) document.querySelector<HTMLElement>('a[href], button')?.focus({ preventScroll: true })
          },
        })
      }}
    >
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
        <path
          d="M8 13V3M3.5 7.5L8 3l4.5 4.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  )
}
