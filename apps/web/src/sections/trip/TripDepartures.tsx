'use client'

import { useMemo } from 'react'
import type { Departure, NoticeSchedule } from '@/content/types'
import { stillAhead } from '@/lib/departures'
import { useNoticeClock } from '@/lib/notices'
import { DepartureCard } from '@/sections/shared/DepartureCard'

/**
 * A journey's dated departures, each with its guide and a Register button.
 *
 * A client component for the one reason the pop-up is: the page was built at
 * some point before it is read, and a departure that has left since must not
 * still be offered. The server's HTML holds every departure that had not left
 * when it was built, so the dates are there without JavaScript; the visitor's
 * clock then takes over and drops the ones that have gone.
 *
 * A closed departure stays in the list, saying so, without a button — the
 * date is still true, and somebody planning around it should not find it gone.
 * A cancelled one does not: it is not going to happen.
 *
 * The card's photograph is the departure's own, or none. The journey's hero is
 * at the top of this page already, and the same picture once per date would
 * be a strip of identical tiles.
 */
export function TripDepartures({
  departures,
  trip,
  renderedAt,
}: {
  departures: Departure[]
  trip: { slug: string; title: string; excerpt: string; regions: string[]; durationDays: number }
  renderedAt: number
}) {
  const schedules = useMemo<NoticeSchedule[]>(
    () => departures.map((d) => ({ startsAt: null, endsAt: d.startDate, showOn: [], hideOn: [] })),
    [departures],
  )
  const now = useNoticeClock(renderedAt, schedules)
  const ahead = departures.filter((d) => stillAhead(d, now))
  if (ahead.length === 0) return null

  /* The first open one carries the section's single filled button. */
  const firstOpen = ahead.find((d) => d.registrationOpen)?.id

  return (
    <ul className="lp-departure-list" aria-label={`Departures of ${trip.title}`}>
      {ahead.map((d) => (
        <li key={d.id}>
          <DepartureCard
            departure={d}
            trip={trip}
            image={d.image}
            now={now}
            primary={d.id === firstOpen}
            showTrip={false}
          />
        </li>
      ))}
    </ul>
  )
}
