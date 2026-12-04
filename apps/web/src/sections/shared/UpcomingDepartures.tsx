'use client'

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { Button, Eyebrow } from '@/design-system'
import type { NoticeSchedule, UpcomingDeparture } from '@/content/types'
import { canRegister } from '@/lib/departures'
import { useClosed, useNoticeClock } from '@/lib/notices'
import { CLOSE_AFTER_MS, POPUP_DELAY_MS, useModalPanel } from './Banners'
import { DepartureCard } from './DepartureCard'

/**
 * The coming-departures pop-up: the dates the office chose to put in front of
 * a visitor, each with its own Register button.
 *
 * Built from the office's pop-up banner's parts — the same panel, scrim, close
 * button and modal behaviour, the same "once per visitor" memory and the same
 * clock — so the two read as one site. It differs in what it holds and in
 * giving way: at most one pop-up a page view, and the office's banner goes
 * first, so this one waits two seconds longer and does not open at all on a
 * page where the banner did (`suppressed`).
 */

/** After the banner's six seconds, so a banner due on this page always wins. */
const DELAY_MS = POPUP_DELAY_MS + 2_000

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
  pathname,
  renderedAt,
  suppressed,
}: {
  departures: UpcomingDeparture[]
  pathname: string
  renderedAt: number
  /** The enquiry drawer is open, or the office's own pop-up has had this page view. */
  suppressed: boolean
}) {
  /* Each departure's start is a moment the offer changes, so the clock wakes
     then — a tab left open over the morning a departure leaves stops offering
     it without a reload. */
  const schedules = useMemo<NoticeSchedule[]>(
    () => departures.map((d) => ({ startsAt: null, endsAt: d.startDate, showOn: [], hideOn: [] })),
    [departures],
  )
  const now = useNoticeClock(renderedAt, schedules)
  const [closed, markClosed] = useClosed()
  const [shown, setShown] = useState<UpcomingDeparture[] | null>(null)
  const [visible, setVisible] = useState(false)

  /* Only what can still be registered for. A closed date belongs on its
     journey's page, said plainly; in something that interrupts the visitor
     it is noise. */
  const open = departures.filter((d) => canRegister(d, now))
  const version = versionOf(open.map((d) => d.id))
  const due = open.length > 0 && closed[MEMORY_ID] !== version

  useEffect(() => {
    if (shown || !due || suppressed) return
    const timer = setTimeout(() => {
      /* Seen when it opens, as the banner is — following a Register button
         or simply moving on both count, and reopening it on the next page is
         what makes people leave a site. */
      markClosed(MEMORY_ID, version)
      setShown(open)
    }, DELAY_MS)
    return () => clearTimeout(timer)
    // `open` is derived from the three below; listing it would restart the timer every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, due, suppressed, version, markClosed])

  useEffect(() => {
    if (!shown) return
    const frame = requestAnimationFrame(() => setVisible(true))
    return () => cancelAnimationFrame(frame)
  }, [shown])

  const close = useCallback(() => {
    setVisible(false)
    setTimeout(() => setShown(null), CLOSE_AFTER_MS)
  }, [])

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
  }, [])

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
        data-count={Math.min(departures.length, 3)}
        style={{
          background: 'var(--paper)',
          color: 'var(--text-body)',
          transform: visible ? 'none' : 'translateY(var(--space-4))',
        }}
      >
        <button type="button" data-popup-close className="lp-popup-close" aria-label="Close" onClick={onClose}>
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <path d="M1 1l12 12M13 1L1 13" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        </button>

        <header className="lp-upcoming-head">
          <Eyebrow>Upcoming trips</Eyebrow>
          <h2 id={headingId} className="lp-upcoming-heading">
            {departures.length === 1 ? 'A date to travel with us' : 'Dates to travel with us'}
          </h2>
        </header>

        {/* A list, so a screen reader says how many there are before the first. */}
        <ul className="lp-upcoming-list" aria-label="Upcoming trips">
          {departures.map((d, i) => (
            <li key={d.id}>
              <DepartureCard
                departure={d}
                trip={d.trip}
                image={d.image ?? d.trip.image}
                now={now}
                primary={i === 0}
                onRegister={onRegister}
              />
            </li>
          ))}
        </ul>

        <footer className="lp-upcoming-foot">
          <Button href="/upcoming-trips" variant="ghost" size="sm">
            All upcoming trips →
          </Button>
        </footer>
      </div>
    </div>
  )
}
