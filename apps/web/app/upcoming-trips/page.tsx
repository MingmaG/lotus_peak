import type { Metadata } from 'next'
import { Eyebrow } from '@/design-system'
import { getContent } from '@/content'
import { IMG } from '@/lib/assets'
import { ogImage } from '@/lib/seo'
import { Reveal } from '@/motion'
import { DepartureGrid } from '@/sections/shared/DepartureGrid'
import { InquiryButton } from '@/sections/shared/InquiryButton'
import { JsonLd } from '@/seo/JsonLd'
import { graphForIndex } from '@/seo/graph'

/**
 * The title and description come from this route's `Page` row, and what the
 * row does not override falls back to what this page shipped with — the same
 * arrangement as every other index on the site.
 */
export async function generateMetadata(): Promise<Metadata> {
  const page = await getContent().pages.byPath('/upcoming-trips')
  const shipped: Metadata = {
    title: 'Upcoming trips',
    description:
      'Small-group journeys through Bhutan on dates already set, each with the guide who leads it. Register for a place, or tell us when you would like to come.',
    openGraph: { images: ogImage(IMG.hike) },
  }

  return {
    ...shipped,
    title: page?.seo.title ?? page?.title ?? shipped.title,
    description: page?.seo.description ?? page?.lead ?? shipped.description,
    robots: { index: !page?.seo.noIndex, follow: true },
  }
}

/**
 * Every dated departure, across every journey — where the menu sends somebody
 * looking for a date, and where the pop-up's dates can still be found once it
 * has been closed.
 *
 * Prerendered, as every page is. The dates are in the HTML as they stood when
 * it was built; `DepartureGrid` then drops any that have left since, by the
 * visitor's clock, and publishing a departure reaches this page through the
 * `trips` tag within a second.
 */
export default async function UpcomingTripsPage() {
  const [page, settings, departures] = await Promise.all([
    getContent().pages.byPath('/upcoming-trips'),
    getContent().settings.get(),
    getContent().departures.upcoming(),
  ])

  const title = page?.title ?? 'Upcoming trips'
  const lead =
    page?.lead ??
    'Small groups, on dates already set, each with the guide who leads it. If none of these suits, tell us when you would like to come and we will build the journey around it.'

  /* One entry per journey: the list says which journeys have dates, and each
     journey's page is where its dates are. */
  const journeys = [...new Map(departures.map((d) => [d.trip.slug, d.trip])).values()]

  return (
    <main
      style={{
        position: 'relative',
        padding: 'var(--space-8) var(--gutter) var(--space-10)',
        maxWidth: 'var(--container)',
        margin: '0 auto',
      }}
    >
      <JsonLd
        graph={await graphForIndex({
          path: '/upcoming-trips',
          title: page?.seo.title ?? title,
          description: page?.seo.description ?? lead ?? settings.defaultSeo.description,
          crumbs: [{ name: 'Upcoming trips', path: '/upcoming-trips' }],
          items: journeys.map((trip) => ({ path: `/trips/${trip.slug}`, name: trip.title })),
          extra: page?.seo.schemaJson,
        })}
      />

      <Reveal>
        <Eyebrow>{page?.eyebrow ?? 'Set dates'}</Eyebrow>
        <h1 style={{ fontSize: 'var(--text-h1)', marginTop: 20, maxWidth: '20ch' }}>{title}</h1>
      </Reveal>

      <Reveal delay={200}>
        <p
          style={{
            marginTop: 20,
            fontSize: 'var(--text-lead)',
            lineHeight: 'var(--leading-lead)',
            maxWidth: 'var(--measure-narrow)',
            color: 'var(--text-muted)',
          }}
        >
          {lead}
        </p>
      </Reveal>

      <DepartureGrid
        items={departures.map((d) => ({ departure: d, trip: d.trip, image: d.image ?? d.trip.image }))}
        renderedAt={Date.now()}
        showTrip
        label="Upcoming trips"
        empty={
          /* Most of these journeys are sold as "we will find a date together",
             so no dates is an ordinary state, not an error, and the page says
             what to do instead. */
          <div style={{ marginTop: 'var(--space-8)', display: 'grid', gap: 'var(--space-5)', justifyItems: 'start' }}>
            <p style={{ maxWidth: 'var(--measure-narrow)' }}>
              There are no set dates just now. Every journey can still be arranged around yours.
            </p>
            <InquiryButton>Tell us when you would like to come</InquiryButton>
          </div>
        }
      />
    </main>
  )
}
