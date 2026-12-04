'use client'

import type { Departure } from '@/content/types'
import { DepartureGrid } from '@/sections/shared/DepartureGrid'

/**
 * A journey's dated departures, each with its guide and a Register button.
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
  return (
    <DepartureGrid
      items={departures.map((departure) => ({ departure, trip, image: departure.image }))}
      renderedAt={renderedAt}
      showTrip={false}
      label={`Upcoming dates of ${trip.title}`}
    />
  )
}
