'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useMemo, type ReactNode } from 'react'
import { Eyebrow } from '@/design-system'
import type { NoticeSchedule, UpcomingDeparture } from '@/content/types'
import { stillAhead, usd } from '@/lib/departures'
import { useNoticeClock } from '@/lib/notices'
import { DepartureCard } from './DepartureCard'

/**
 * The Upcoming trips page: one row per journey, its dates beside it.
 *
 * A journey with three dates used to be three cards repeating the same
 * photograph, title and description, and a reader had to work out that they
 * were one journey. Now the journey is said once — cover, name, places,
 * length, the words — and its dates stand in a column of their own on the
 * right, each a card of one size with its own guide, price and Register
 * button, because those differ from one date to the next. However many dates
 * the office sets, the column shows one and a half and scrolls, so
 * one busy journey does not push the rest of the page away.
 *
 * On a phone the row stands up — cover, words, then the dates as a row of
 * cards swiped sideways. A scrolling box inside a scrolling page traps a
 * thumb; a sideways row does not.
 *
 * A client component, as `DepartureGrid` is: the page was built before it is
 * read, and the visitor's clock drops a date that has left since.
 */
export function DeparturesByJourney({
  departures,
  renderedAt,
  empty = null,
}: {
  departures: UpcomingDeparture[]
  renderedAt: number
  /** Drawn when every date has gone by the visitor's clock. */
  empty?: ReactNode
}) {
  const schedules = useMemo<NoticeSchedule[]>(
    () => departures.map((d) => ({ startsAt: null, endsAt: d.startDate, showOn: [], hideOn: [] })),
    [departures],
  )
  const now = useNoticeClock(renderedAt, schedules)
  const ahead = departures.filter((d) => stillAhead(d, now))
  if (ahead.length === 0) return <>{empty}</>

  /* In the order of each journey's soonest date — the list arrives sorted by
     date, and a Map keeps the order keys were first seen in. */
  const journeys = new Map<string, UpcomingDeparture[]>()
  for (const d of ahead) journeys.set(d.trip.slug, [...(journeys.get(d.trip.slug) ?? []), d])

  return (
    <ul className="lp-journey-rows" aria-label="Upcoming trips">
      {[...journeys.values()].map((dates) => (
        /* The id is where the strip at the top of every page sends somebody. */
        <li key={dates[0]!.trip.slug} id={`journey-${dates[0]!.trip.slug}`} className="lp-journey-anchor">
          <JourneyRow dates={dates} now={now} />
        </li>
      ))}
    </ul>
  )
}

function JourneyRow({ dates, now }: { dates: UpcomingDeparture[]; now: number }) {
  const trip = dates[0]!.trip
  const href = `/trips/${trip.slug}`
  const priced = dates.map((d) => d.priceUsd).filter((p) => p > 0)
  const from = priced.length > 0 ? Math.min(...priced) : null
  const differ = new Set(priced).size > 1

  return (
    <article className="lp-journey-row" aria-label={trip.title}>
      <Link href={href} className="lp-journey-row-cover" tabIndex={-1} aria-hidden>
        {trip.image && (
          <Image
            src={trip.image.src}
            alt=""
            fill
            sizes="(max-width: 900px) 100vw, 280px"
            style={{
              objectFit: 'cover',
              objectPosition: `${Math.round(trip.image.focal[0] * 100)}% ${Math.round(trip.image.focal[1] * 100)}%`,
            }}
          />
        )}
      </Link>

      <div className="lp-journey-row-words">
        <Eyebrow>{trip.regions.join(' · ')}</Eyebrow>
        <h2 className="lp-journey-row-title">
          <Link href={href}>{trip.title}</Link>
        </h2>
        <p className="lp-journey-row-meta">
          {[
            `${trip.durationDays} days`,
            dates.length === 1 ? 'One set departure' : `${dates.length} set departures`,
            from !== null ? `${differ ? 'from ' : ''}${usd(from)} per person` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        {trip.excerpt && <p className="lp-journey-row-excerpt">{trip.excerpt}</p>}
        <Link href={href} className="lp-journey-row-more">
          About this journey →
        </Link>
      </div>

      <ul className="lp-journey-row-dates" aria-label={`Dates for ${trip.title}`} tabIndex={dates.length > 1 ? 0 : undefined}>
        {dates.map((d) => (
          <li key={d.id}>
            <DepartureCard departure={d} trip={d.trip} image={null} now={now} showTrip={false} />
          </li>
        ))}
      </ul>
    </article>
  )
}
