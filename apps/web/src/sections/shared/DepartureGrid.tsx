'use client'

import { useMemo, type ReactNode } from 'react'
import type { BannerImage, Departure, NoticeSchedule } from '@/content/types'
import { stillAhead } from '@/lib/departures'
import { useNoticeClock } from '@/lib/notices'
import { DepartureCard } from './DepartureCard'

export type DepartureGridItem = {
  departure: Departure
  trip: { slug: string; title: string; excerpt: string; regions: string[]; durationDays: number }
  image: BannerImage | null
}

/**
 * Departures as a grid of cards — a journey page's dates, and the Upcoming trips
 * page's dates across every journey.
 *
 * A client component for the reason the pop-up is one: the page was built at
 * some point before it is read, and a departure that has left since must not
 * still be offered. The server's HTML holds every departure that had not left
 * when it was built, so the dates are there without JavaScript; the visitor's
 * clock then takes over and drops the ones that have gone.
 *
 * A closed departure stays, saying so, without a button — the date is still
 * true, and somebody planning around it should not find it gone. A cancelled
 * one does not: it is not going to happen.
 */
export function DepartureGrid({
  items,
  renderedAt,
  showTrip,
  label,
  empty = null,
}: {
  items: DepartureGridItem[]
  renderedAt: number
  /** Off on a journey's own page, where the journey is already the page. */
  showTrip: boolean
  label: string
  /** Drawn when every date has gone by the visitor's clock. */
  empty?: ReactNode
}) {
  const schedules = useMemo<NoticeSchedule[]>(
    () => items.map(({ departure }) => ({ startsAt: null, endsAt: departure.startDate, showOn: [], hideOn: [] })),
    [items],
  )
  const now = useNoticeClock(renderedAt, schedules)
  const ahead = items.filter(({ departure }) => stillAhead(departure, now))
  if (ahead.length === 0) return <>{empty}</>

  /* The first open one carries the section's single filled button. */
  const firstOpen = ahead.find(({ departure }) => departure.registrationOpen)?.departure.id

  return (
    <ul className="lp-departure-list" aria-label={label}>
      {ahead.map(({ departure, trip, image }) => (
        <li key={departure.id}>
          <DepartureCard
            departure={departure}
            trip={trip}
            image={image}
            now={now}
            primary={departure.id === firstOpen}
            showTrip={showTrip}
          />
        </li>
      ))}
    </ul>
  )
}
