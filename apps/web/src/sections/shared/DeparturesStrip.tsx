'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import type { DeparturesStrip as Strip } from '@/content/types'
import { departureDates, stillAhead, usd } from '@/lib/departures'
import { usePrefersReducedMotion } from '@/motion'

/**
 * The upcoming-trips strip: one thin line above every page.
 *
 * A label, one departure at a time — the journey, its dates, its price — and
 * a link to the Upcoming trips page. Each departure links to its journey's
 * row on that page. With several, they take turns: the one showing slides up
 * and out and the next slides up into its place, every breath, held while
 * the pointer or focus is on the strip. Under reduced motion they do not turn
 * on their own at all; the link to the page is how the rest are found.
 *
 * Always one line. The window is a single line tall and the journey's name is
 * what gives way (an ellipsis) when the screen is narrow; on a phone the
 * price is dropped before the name is.
 *
 * The office's colours arrive as data and are set as custom properties, so
 * the fallbacks — the design's own — stay in the stylesheet with the tokens.
 * Not on the Upcoming trips page itself, which is what it advertises.
 */
export function DeparturesStrip({
  strip,
  pathname,
  renderedAt,
}: {
  strip: Strip
  pathname: string
  renderedAt: number
}) {
  const reduced = usePrefersReducedMotion()

  /* The page may be older than a departure that has since left: the
     visitor's clock decides, after hydration. Before it, the build's. */
  const [now, setNow] = useState(renderedAt)
  useEffect(() => setNow(Date.now()), [])

  const shown = useMemo(
    () => strip.departures.filter((d) => stillAhead(d, now)),
    [strip.departures, now],
  )

  /* `turn` only ever grows, so each change mounts a fresh pair of slides and
     their keyframes run from the start. */
  const [turn, setTurn] = useState(0)
  const [held, setHeld] = useState(false)
  const count = shown.length

  useEffect(() => {
    if (count < 2 || held || reduced) return
    const timer = setTimeout(() => setTurn((t) => t + 1), breathMs())
    return () => clearTimeout(timer)
  }, [count, held, reduced, turn])

  if (!strip.enabled || count === 0 || pathname === '/upcoming-trips') return null

  const current = shown[turn % count]!
  const previous = turn > 0 && count > 1 ? shown[(turn - 1) % count]! : null

  const colours = {
    ['--strip-bg' as string]: strip.colours.background ?? undefined,
    ['--strip-fg' as string]: strip.colours.text ?? undefined,
    ['--strip-accent' as string]: strip.colours.accent ?? undefined,
  } as CSSProperties

  return (
    <aside
      aria-label={strip.label}
      className="lp-strip"
      style={colours}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setHeld(false)
      }}
    >
      <div className="lp-strip-inner">
        <span className="lp-strip-chip">{strip.label}</span>

        <div className="lp-strip-window">
          {previous && (
            <span key={`out-${turn}`} className="lp-strip-slide lp-strip-out" aria-hidden="true" inert>
              <Line departure={previous} />
            </span>
          )}
          <Link
            key={`in-${turn}`}
            href={`/upcoming-trips#journey-${current.trip.slug}`}
            className={`lp-strip-slide${previous ? ' lp-strip-in' : ''}`}
          >
            <Line departure={current} />
          </Link>
        </div>

        <Link href="/upcoming-trips" className="lp-strip-link" aria-label={strip.linkLabel}>
          {/* On a phone only the arrow shows; the name stays for a screen reader. */}
          <span className="lp-strip-link-text">{strip.linkLabel}</span>
          <svg width="12" height="9" viewBox="0 0 14 10" aria-hidden="true">
            <path d="M1 5h11M8.5 1.5L12 5 8.5 8.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
          </svg>
        </Link>
      </div>
    </aside>
  )
}

function Line({ departure }: { departure: Strip['departures'][number] }) {
  return (
    <>
      <strong className="lp-strip-title">{departure.trip.title}</strong>
      <span className="lp-strip-dates">{departureDates(departure)}</span>
      <span className="lp-strip-price">from {usd(departure.priceUsd)}</span>
    </>
  )
}

/** One of the design's breaths, read from `--dur-breath`: how long each departure stays. */
function breathMs(): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--dur-breath').trim()
  const value = parseFloat(raw)
  /* Only a token that failed to load reaches the fallback, and then 8s is what it says. */
  return Number.isFinite(value) && value > 0 ? value * (raw.endsWith('ms') ? 1 : 1000) : 8000
}
