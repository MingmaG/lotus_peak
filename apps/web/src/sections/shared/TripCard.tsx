import { TrekCard, type TrekCardProps } from '@/design-system'
import { getContent } from '@/content'
import { fmt, type Trip } from '@/content/types'
import { departureNote } from '@/lib/departures'
import { Reveal } from '@/motion'

/**
 * A journey as a card — the one on the home page's "Our trips" — wherever a
 * journey is offered: the home page, the trips index, a page's trips band, a
 * journey's related journeys, the journeys through a place, the journeys an
 * entry is about.
 *
 * One component so they cannot drift, and so each carries the line about its
 * set departures without every page having to remember to pass it. The
 * departures are read here; Next asks the panel for them once per render
 * however many cards are on the page.
 */
export async function TripCard({
  trip,
  short = true,
  ...card
}: {
  trip: Trip
  /** The first two regions, for a narrow card; false lists them all. */
  short?: boolean
} & Partial<Omit<TrekCardProps, 'title' | 'href' | 'note'>>) {
  const departures = await getContent().departures.upcoming()
  return (
    <TrekCard
      href={`/trips/${trip.slug}`}
      image={trip.heroImage}
      imageAlt={trip.heroAlt}
      region={short ? fmt.regionsShort(trip) : fmt.regions(trip)}
      title={trip.title}
      days={fmt.duration(trip)}
      altitude={fmt.altitude(trip)}
      difficulty={trip.difficulty}
      price={fmt.price(trip)}
      note={departureNote(trip.slug, departures)}
      {...card}
    />
  )
}

/** Journeys as a grid of cards, entering one after another. */
export function TripCardGrid({ trips, sizes }: { trips: Trip[]; sizes?: string }) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
        gap: 'var(--space-7)',
        marginTop: 'var(--space-7)',
      }}
    >
      {trips.map((trip, i) => (
        <Reveal key={trip.slug} delay={i * 200} y={40}>
          <TripCard trip={trip} sizes={sizes ?? '(max-width: 900px) 100vw, 30vw'} />
        </Reveal>
      ))}
    </div>
  )
}
