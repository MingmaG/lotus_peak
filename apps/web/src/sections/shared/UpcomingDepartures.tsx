'use client'

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Eyebrow } from '@/design-system'
import type { NoticeSchedule, PopupTiming, UpcomingDeparture } from '@/content/types'
import { canRegister } from '@/lib/departures'
import { cssMs } from '@/lib/glide'
import { remainingDelay, useClosed, useNoticeClock, usePageStart } from '@/lib/notices'
import { CLOSE_AFTER_MS, closeOnLink, useModalPanel } from './Banners'
import { DepartureCard } from './DepartureCard'

/**
 * The coming-departures pop-up: the dates the office chose to put in front of
 * a visitor, each with its own Register button.
 *
 * Built from the office's pop-up banner's parts — the same panel, scrim, close
 * button and modal behaviour, the same memory and the same clock — and drawn
 * on the blue of an ink banner, as a carousel of short slides rather than a
 * grid of tall cards, so the two read as one site. How soon it opens and how
 * often it comes back are the office's choice, on the Departures screen
 * (`timing`).
 *
 * First in the queue: the office's banners wait while this has something to
 * offer (`onDue`), and the first of them counts its delay from when this one
 * closed (`onDone`).
 */

/** One entry in the closed-notices memory, whatever the dates in it. */
const MEMORY_ID = 'departures-popup'

/**
 * Which departures were on offer, as a short word. Closing the pop-up closes
 * it for this set; a date the office adds later makes it a different set, and
 * the pop-up may open once more for it. Hashed because the memory is read by
 * a script in `<head>` that keeps only word characters.
 */
function versionOf(ids: string[]): string {
  let h = 5381
  for (const c of [...ids].sort().join(',')) h = ((h << 5) + h + c.charCodeAt(0)) | 0
  return (h >>> 0).toString(36)
}

export function UpcomingDeparturesPopup({
  departures,
  timing,
  pathname,
  renderedAt,
  suppressed,
  onDue,
  onDone,
  onLeave,
}: {
  departures: UpcomingDeparture[]
  timing: PopupTiming
  pathname: string
  renderedAt: number
  /** The enquiry drawer is open. */
  suppressed: boolean
  /**
   * Whether this pop-up is waiting to open or is open — `null` until the
   * visitor's memory has been read, because until then nobody knows, and a
   * banner with no delay must not take the first turn in that moment.
   */
  onDue: (due: boolean | null) => void
  /** Told when it has closed, so the next in the queue counts from then. */
  onDone: (at: number) => void
  /** Told when a link in it is taking the visitor to another page; the queue waits for it. */
  onLeave: () => void
}) {
  /* Each departure's start is a moment the offer changes, so the clock wakes
     then — a tab left open over the morning a departure leaves stops offering
     it without a reload. */
  const schedules = useMemo<NoticeSchedule[]>(
    () => departures.map((d) => ({ startsAt: null, endsAt: d.startDate, showOn: [], hideOn: [] })),
    [departures],
  )
  const now = useNoticeClock(renderedAt, schedules)
  const [closed, markClosed, ready] = useClosed(pathname)
  const pageStart = usePageStart(pathname)
  const [shown, setShown] = useState<UpcomingDeparture[] | null>(null)
  const [visible, setVisible] = useState(false)

  /* Only what can still be registered for. A closed date belongs on its
     journey's page, said plainly; in something that interrupts the visitor
     it is noise. */
  const open = departures.filter((d) => canRegister(d, now))
  const version = versionOf(open.map((d) => d.id))
  const due = ready && open.length > 0 && closed[MEMORY_ID] !== version

  useEffect(() => {
    if (shown || !due || suppressed) return
    const timer = setTimeout(() => {
      /* Seen when it opens, as the banner is — following a Register button
         or simply moving on both count, and reopening it on the next page is
         what makes people leave a site. */
      markClosed(MEMORY_ID, version, timing.frequency)
      setShown(open)
    }, remainingDelay(timing.delaySeconds, pageStart))
    return () => clearTimeout(timer)
    // `open` is derived from the three below; listing it would restart the timer every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, due, suppressed, version, markClosed, pageStart, timing])

  useEffect(() => {
    if (!shown) return
    const frame = requestAnimationFrame(() => setVisible(true))
    return () => cancelAnimationFrame(frame)
  }, [shown])

  const close = useCallback(() => {
    setVisible(false)
    setTimeout(() => {
      setShown(null)
      onDone(performance.now())
    }, CLOSE_AFTER_MS)
  }, [onDone])

  const reportDue = ready ? Boolean(shown) || due : null
  useEffect(() => onDue(reportDue), [reportDue, onDue])

  /**
   * Gone at once, for a Register button — not faded.
   *
   * The drawer opens in the same click. A pop-up still fading out would
   * unmount 900 ms later and its cleanup would hand back the page's scrolling
   * underneath the open drawer, and take focus out of the form. Unmounted in
   * the same commit, its cleanup runs before the drawer's setup does, and the
   * drawer takes the page from there.
   */
  const dismiss = useCallback(() => {
    setVisible(false)
    setShown(null)
    onLeave()
  }, [onLeave])

  /* A link inside it — "All journeys" — leaves the page; the pop-up goes with it. */
  useEffect(() => {
    setVisible(false)
    setShown(null)
  }, [pathname])

  if (!shown) return null
  return <Dialog departures={shown} now={now} visible={visible} onClose={close} onRegister={dismiss} />
}

function Dialog({
  departures,
  now,
  visible,
  onClose,
  onRegister,
}: {
  departures: UpcomingDeparture[]
  now: number
  visible: boolean
  onClose: () => void
  onRegister: () => void
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const headingId = useId()
  useModalPanel(panelRef, onClose)

  return (
    <div className="lp-popup" style={{ opacity: visible ? 1 : 0, pointerEvents: visible ? 'auto' : 'none' }}>
      <div aria-hidden="true" className="lp-popup-scrim" onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="lp-popup-panel lp-upcoming-panel"
        onClickCapture={closeOnLink(onClose, onRegister)}
        data-single={departures.length === 1 || undefined}
        style={{ transform: visible ? 'none' : 'translateY(var(--space-4))' }}
      >
        <button type="button" data-popup-close className="lp-popup-close" aria-label="Close" onClick={onClose}>
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <path d="M1 1l12 12M13 1L1 13" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        </button>

        <header className="lp-upcoming-head">
          <Eyebrow tone="inverse">Upcoming trips</Eyebrow>
          <h2 id={headingId} className="lp-upcoming-heading">
            {departures.length === 1 ? 'A date to travel with us' : 'Dates to travel with us'}
          </h2>
        </header>

        <Carousel departures={departures} now={now} onRegister={onRegister} />
      </div>
    </div>
  )
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The dates as a carousel on the banners' blue ground: one slide in view and
 * the edge of the next, so it stays one short row however many dates the
 * office chose, rather than a sheet that grows a card taller with each.
 *
 * It turns on its own every `--dur-carousel`, slowly, the way the hero breathes
 * — and stops for good the moment the visitor takes it in hand (an arrow, a
 * dot, a swipe, a key), because a slide moving away from someone reading it is
 * the one thing a carousel must never do. Hovering or focusing it holds it too.
 * Under reduced motion it never moves on its own and every turn is a jump.
 *
 * The strip is a native scroll-snap row, so a finger drags it on a phone with
 * nothing in between; which slide is in view is read back from it, not kept
 * beside it, so a swipe and the arrows can never disagree.
 */
function Carousel({
  departures,
  now,
  onRegister,
}: {
  departures: UpcomingDeparture[]
  now: number
  onRegister: () => void
}) {
  const trackRef = useRef<HTMLUListElement>(null)
  const [active, setActive] = useState(0)
  const [held, setHeld] = useState(false)
  const [taken, setTaken] = useState(false)
  const n = departures.length

  /* The slide mostly in view is the current one. The next only ever peeks,
     well under the threshold, so it never counts. */
  useEffect(() => {
    const track = trackRef.current
    if (!track || n < 2) return
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.index))
        }
      },
      { root: track, threshold: 0.6 },
    )
    for (const slide of Array.from(track.children)) io.observe(slide)
    return () => io.disconnect()
  }, [n])

  const go = useCallback(
    (index: number) => {
      const track = trackRef.current
      const slides = track ? (Array.from(track.children) as HTMLElement[]) : []
      const target = slides[((index % n) + n) % n]
      if (!track || !target || !slides[0]) return
      /* Measured from the first slide, which sits exactly one padding in —
         the same inset scroll-snap rests each slide at. */
      track.scrollTo({ left: target.offsetLeft - slides[0].offsetLeft, behavior: reducedMotion() ? 'auto' : 'smooth' })
    },
    [n],
  )

  useEffect(() => {
    if (n < 2 || held || taken) return
    const rest = cssMs('--dur-carousel')
    if (rest <= 0) return
    const timer = setTimeout(() => go(active + 1), rest)
    return () => clearTimeout(timer)
  }, [active, held, taken, n, go])

  const step = (delta: number) => {
    setTaken(true)
    go(active + delta)
  }

  return (
    <section
      className="lp-carousel"
      aria-roledescription="carousel"
      aria-label="Upcoming trips"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocusCapture={() => setHeld(true)}
      onBlurCapture={() => setHeld(false)}
      onPointerDown={() => setTaken(true)}
      onWheel={(e) => {
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) setTaken(true)
      }}
      onKeyDown={(e) => {
        if (n < 2) return
        if (e.key === 'ArrowRight') step(1)
        else if (e.key === 'ArrowLeft') step(-1)
        else return
        e.preventDefault()
      }}
    >
      <ul ref={trackRef} className="lp-upcoming-list">
        {departures.map((d, i) => (
          <li
            key={d.id}
            data-index={i}
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${n}`}
            /* The peeking slide is a hint, not a place to tab into. */
            inert={n > 1 && i !== active ? true : undefined}
          >
            <DepartureCard
              departure={d}
              trip={d.trip}
              image={d.image ?? d.trip.image}
              now={now}
              onRegister={onRegister}
              slide
            />
          </li>
        ))}
      </ul>

      <div className="lp-carousel-bar">
        {n > 1 && (
          <div className="lp-carousel-dots">
            {departures.map((d, i) => (
              <button
                key={d.id}
                type="button"
                className="lp-carousel-dot"
                data-popup-keep
                aria-label={`${d.trip.title}, ${i + 1} of ${n}`}
                aria-current={i === active || undefined}
                onClick={() => {
                  setTaken(true)
                  go(i)
                }}
              />
            ))}
          </div>
        )}
        <Link href="/upcoming-trips" className="lp-carousel-all">
          All upcoming trips →
        </Link>
        {n > 1 && (
          <div className="lp-carousel-arrows">
            <button type="button" className="lp-carousel-arrow" data-popup-keep aria-label="Previous trip" onClick={() => step(-1)}>
              <Chevron flip />
            </button>
            <button type="button" className="lp-carousel-arrow" data-popup-keep aria-label="Next trip" onClick={() => step(1)}>
              <Chevron />
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

function Chevron({ flip }: { flip?: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M5 2l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
