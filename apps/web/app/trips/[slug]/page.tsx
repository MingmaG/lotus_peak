import { VideoEmbed } from '@/components/site/VideoEmbed'
import Image from 'next/image'
import { Prose } from '@/components/site/Prose'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Badge, Button, Divider, Eyebrow, Reflection, SiteIcon, Tooltip } from '@/design-system'
import { getContent } from '@/content'
import { fmt, type TripPhoto } from '@/content/types'
import { NO_SEO, entityMetadata } from '@/lib/seo'
import { whatsappHref } from '@/lib/whatsapp'
import { Reveal } from '@/motion'
import { BandLink } from '@/sections/shared/BandCta'
import { EnquiryForm } from '@/sections/shared/EnquiryForm'
import { Centered, Fact, KeraRule, Section } from '@/sections/shared/Section'
import { NextDeparture } from '@/sections/trip/NextDeparture'
import { SectionNav } from '@/sections/trip/SectionNav'
import { TripDepartures } from '@/sections/trip/TripDepartures'
import { TripFaq, TripItinerary } from '@/sections/trip/TripItinerary'
import { TripGallery } from '@/sections/trip/TripGallery'
import { TripHero } from '@/sections/trip/TripHero'
import { TripRelated } from '@/sections/trip/TripRelated'
import { TripOverviewImages } from '@/sections/trip/TripOverviewImages'
import { JsonLd } from '@/seo/JsonLd'
import { graphForTrip } from '@/seo/graph'

export async function generateStaticParams() {
  return (await getContent().trips.slugs()).map((slug) => ({ slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const trip = await getContent().trips.bySlug(slug)
  if (!trip) return {}
  /* The journey's SEO tab, through the same resolver as every other page.
     This page once wrote its own title and photograph and ignored the tab
     entirely: the sharing picture, the meta title and description, the
     canonical and `noindex` were saved in the panel and changed nothing. */
  return entityMetadata({
    path: `/trips/${trip.slug}`,
    title: trip.title,
    description: trip.excerpt,
    image: trip.heroImage,
    seo: trip.seo ?? NO_SEO,
  })
}

/**
 * The same photograph twice is one photograph.
 *
 * A picture good enough for the gallery band is often also hung on the day it
 * was taken, and the band would otherwise show it once for each — and count it
 * twice in "view all N photographs".
 */
function uniqueBySrc(photos: TripPhoto[]): TripPhoto[] {
  const seen = new Set<string>()
  const out: TripPhoto[] = []
  for (const photo of photos) {
    if (seen.has(photo.src)) continue
    seen.add(photo.src)
    out.push(photo)
  }
  return out
}

/**
 * What is and is not in the price, each line with its mark.
 *
 * The heading already says which list this is; the mark is so that a reader
 * scanning down the page — or one comparing the two columns stacked on a
 * phone — never has to look back up to know. The mark is decorative, so a
 * screen reader hears the heading once and the lines plainly.
 */
function List({ items, mark }: { items: string[]; mark: 'yes' | 'no' }) {
  return (
    <ul className="lp-included" data-mark={mark}>
      {items.map((x) => (
        <li key={x}>
          <svg className="lp-included-mark" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            {mark === 'yes' ? (
              <path d="M3 8.5l3.2 3.2L13 4.8" />
            ) : (
              <path d="M4 4l8 8M12 4l-8 8" />
            )}
          </svg>
          <span>{x}</span>
        </li>
      ))}
    </ul>
  )
}

export default async function TripPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const content = getContent()
  const trip = await content.trips.bySlug(slug)
  if (!trip) notFound()

  const [reflections, settings] = await Promise.all([
    content.reflections.list({ featured: true, limit: 2 }),
    content.settings.get(),
  ])

  /* The band draws the journey's own photographs and the ones hung on its
     days. The office adds a day's pictures while writing that day, and the
     band is titled "what the days look like" — a visitor asking exactly that
     should not have to open eleven days to find them.
     Composed here rather than in the provider: the record goes on saying which
     photographs the office chose for the band and which belong to a day, and
     both already travel on it. */
  const galleryPhotos = uniqueBySrc([
    ...trip.gallery,
    ...trip.itinerary.flatMap((day) => day.images ?? []),
  ])

  /* Hidden by the office, or nothing to show: either way there is no band,
     and the sub-nav must not offer a jump to it. */
  const showGallery = trip.sections.gallery && galleryPhotos.length > 0

  const badges: [string, 'neutral' | 'pine' | 'saffron' | 'gold'][] = [
    [fmt.duration(trip), 'neutral'],
    [trip.difficulty, 'pine'],
    [`${fmt.altitude(trip)} high point`, 'neutral'],
    [trip.seasonLabel, 'saffron'],
    [trip.paceNote, 'gold'],
    /**
     * Whatever else the office added, after the five the design fixes.
     *
     * Appended rather than mixed in, so the row always opens with the same
     * five in the same order — somebody comparing two journeys is reading
     * position as much as label. All neutral: the four colours already mean
     * something here, and a sixth badge borrowing one would be claiming it.
     */
    ...trip.stats.map(
      (stat): [string, 'neutral'] => [`${stat.value} ${stat.label.toLowerCase()}`, 'neutral'],
    ),
  ]

  return (
    <main>
      <JsonLd graph={await graphForTrip(trip)} />
      <TripHero
        image={trip.heroImage}
        alt={trip.heroAlt}
        title={trip.title}
        meta={`${fmt.duration(trip)} · ${fmt.nights(trip)}`}
        regions={fmt.regions(trip)}
      />

      {/* No entry for the departures: a ninth label wraps the rail onto a
          second line at desktop widths, and the dates sit directly above
          Enquiry, which the rail already reaches. */}
      <SectionNav hide={showGallery ? [] : ['gallery']} title={trip.title} />

      <Section id="overview" num="01" eyebrow="Overview" style={{ paddingBottom: 0 }}>
        <div
          className="lp-two-col"
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)',
            gap: 'var(--space-10)',
            alignItems: 'start',
            marginTop: 'var(--space-8)',
          }}
        >
          {/* The main photograph carries a description only when it is not
              the hero, which is already described at the top of this page. */}
          <TripOverviewImages
            main={trip.overviewImage}
            mainAlt={
              trip.overviewImage === trip.heroImage ? undefined : trip.overviewImageAlt
            }
            inset={trip.overviewInset}
            insetAlt={trip.overviewInsetAlt}
          />

          <div>
            <Reveal>
              <h2 style={{ fontSize: 'var(--text-h2)', maxWidth: '18ch' }}>{trip.excerpt}</h2>
            </Reveal>
            <Reveal delay={240}>
              {/* Rich text now, so the first paragraph's lead type is a CSS
                  rule rather than an index — see `.lp-prose-lead`. */}
              <Prose
                html={trip.overview}
                className="lp-prose-lead"
                style={{ marginTop: 28 }}
              />
            </Reveal>
            <Reveal delay={480}>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 32 }}>
                {badges.map(([label, tone]) => (
                  <Badge key={label} tone={tone}>
                    {label}
                  </Badge>
                ))}
              </div>
            </Reveal>
          </div>
        </div>
      </Section>

      <Section id="highlights" style={{ paddingTop: 'var(--space-9)' }}>
        <div
          className="lp-two-col"
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0,2fr) minmax(0,3fr)',
            gap: 'var(--space-10)',
            alignItems: 'start',
          }}
        >
          <div>
            <h3 style={{ fontSize: 'var(--text-h3)' }}>At a glance</h3>
            <div
              className="lp-facts"
              style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px 40px', marginTop: 32 }}
            >
              <Fact label="Destination" value="Bhutan" />
              <Fact label="Region" value={fmt.regions(trip)} />
              <Fact label="Journey" value={trip.journeyLabel} />
              <Fact label="Length" value={fmt.length(trip)} />
              <Fact label="High point" value={fmt.altitude(trip)} />
              <Fact label="Pace" value={trip.difficulty} />
            </div>

            <div
              style={{
                marginTop: 40,
                display: 'grid',
                gridTemplateColumns: 'auto 1fr',
                gap: 20,
                alignItems: 'center',
                padding: 24,
                background: 'var(--surface-sunken)',
                borderRadius: 'var(--radius-sm)',
              }}
            >
              <SiteIcon name="dzong" size={48} color="var(--maroon)" />
              <div style={{ fontSize: 'var(--text-small)', color: 'var(--text-muted)' }}>
                <p style={{ margin: 0 }}>
                  From{' '}
                  <strong style={{ color: 'var(--ink)', fontWeight: 500 }}>{fmt.price(trip)}</strong> per
                  adult, including the{' '}
                  <Tooltip label={`Sustainable Development Fee, US$${settings.sdfPerNightUsd} per night`}>
                    <span style={{ borderBottom: '1px dotted var(--border-strong)' }}>SDF</span>
                  </Tooltip>
                  .
                </p>

                {/* What the office wrote about the price, where they wrote
                    anything. Rich text, because "what it includes" is a
                    sentence with a link in it. */}
                {trip.priceNote && (
                  <Prose html={trip.priceNote} compact style={{ marginTop: 10 }} />
                )}
              </div>
            </div>

            {trip.departures.length > 0 && (
              <NextDeparture departures={trip.departures} renderedAt={Date.now()} />
            )}

            {/**
             * The price by party size.
             *
             * Bhutan's tariff falls as a group grows, so the "from" figure
             * above is the largest group's price and is the wrong number for
             * two people travelling together — which is most of them. Shown
             * only where the office has filled the tiers in; a journey with one
             * price keeps the single line it always had.
             */}
            {trip.pricingTiers.length > 0 && (
              <Reveal>
                <table
                  className="lp-price-table"
                  style={{ marginTop: 24, width: '100%', borderCollapse: 'collapse' }}
                >
                  <caption
                    style={{
                      captionSide: 'top',
                      textAlign: 'left',
                      paddingBottom: 10,
                      fontSize: 'var(--text-label)',
                      letterSpacing: 'var(--tracking-label)',
                      textTransform: 'uppercase',
                      color: 'var(--text-muted)',
                    }}
                  >
                    Per adult, by party size
                  </caption>
                  <tbody>
                    {trip.pricingTiers.map((tier) => (
                      <tr
                        key={tier.label}
                        style={{ borderBottom: '1px solid var(--border-hairline)' }}
                      >
                        <th
                          scope="row"
                          style={{
                            textAlign: 'left',
                            fontWeight: 400,
                            padding: '10px 0',
                            verticalAlign: 'top',
                          }}
                        >
                          {tier.label}
                          {tier.note && (
                            <span
                              style={{
                                display: 'block',
                                fontSize: 'var(--text-small)',
                                color: 'var(--text-faint)',
                              }}
                            >
                              {tier.note}
                            </span>
                          )}
                        </th>
                        <td style={{ textAlign: 'right', padding: '10px 0', whiteSpace: 'nowrap' }}>
                          {tier.wasPriceUsd !== null && (
                            <s style={{ color: 'var(--text-faint)', marginRight: 8 }}>
                              US$ {tier.wasPriceUsd.toLocaleString('en-GB')}
                            </s>
                          )}
                          US$ {tier.priceUsd.toLocaleString('en-GB')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Reveal>
            )}
          </div>

          <div>
            <Reveal>
              <h3 style={{ fontSize: 'var(--text-h3)' }}>Highlights</h3>
            </Reveal>
            <ul style={{ margin: '32px 0 0', padding: 0, listStyle: 'none', display: 'grid', gap: 22 }}>
              {trip.highlights.map((h, i) => (
                <Reveal
                  as="li"
                  key={h}
                  delay={i * 140}
                  y={18}
                  style={{ display: 'grid', gridTemplateColumns: '28px 1fr', gap: 20, alignItems: 'baseline' }}
                >
                  <span
                    style={{
                      display: 'block',
                      width: 20,
                      borderTop: '1px solid var(--saffron)',
                      transform: 'translateY(-4px)',
                    }}
                  />
                  <span style={{ color: 'var(--text-muted)' }}>{h}</span>
                </Reveal>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      <KeraRule />

      {/**
        * The journey's dated departures, with the guide for each and a
        * Register button that chooses that date in the enquiry form below.
        *
        * Not in the design, which sells journeys rather than dates, and so
        * drawn only when the office has published one: a journey with none
        * reads exactly as the design has it. Above the enquiry band, because
        * a set date is the more specific of the two offers and "or write to
        * us" is the natural thing to read after it.
        */}
      {trip.departures.length > 0 && (
        <Section
          id="departures"
          eyebrow="Upcoming dates"
          title="Travel on a set date"
          lead="Small groups, on dates already set. If none of these suits, tell us when you would like to come and we will build the journey around it."
        >
          <TripDepartures
            departures={trip.departures}
            trip={{
              slug: trip.slug,
              title: trip.title,
              excerpt: trip.excerpt,
              regions: trip.regions,
              durationDays: trip.durationDays,
            }}
            renderedAt={Date.now()}
          />
        </Section>
      )}

      <Section id="enquiry" style={{ background: 'var(--surface-sunken)' }}>
        <div
          className="lp-two-col"
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0,2fr) minmax(0,3fr)',
            gap: 'var(--space-10)',
            alignItems: 'start',
          }}
        >
          <div>
            <Eyebrow number="02">Enquiry</Eyebrow>
            <h2 style={{ fontSize: 'var(--text-h2)', marginTop: 20, maxWidth: '14ch' }}>
              We are here to help you on your way
            </h2>
            <div style={{ display: 'grid', gap: 20, marginTop: 36 }}>
              {/* WhatsApp only where the office has a number, and its message
                  names this journey — the same link as the floating button. */}
              {(
                [
                  ['Call', settings.contact.phone],
                  ...(settings.whatsapp
                    ? [
                        [
                          settings.whatsapp.label,
                          <a
                            key="whatsapp"
                            href={whatsappHref(settings.whatsapp, trip)}
                            target="_blank"
                            rel="noreferrer noopener"
                            style={{
                              color: 'inherit',
                              textDecoration: 'underline',
                              textDecorationColor: 'var(--gold)',
                              textUnderlineOffset: 4,
                            }}
                          >
                            {settings.whatsapp.display}
                          </a>,
                        ] as const,
                      ]
                    : []),
                  ['Write', settings.contact.email],
                  ['Reply', settings.contact.replyPromise],
                ] as const
              ).map(([t, b]) => (
                /* 72px fits "Call", "Write" and "Reply"; "WhatsApp" in the
                   same letter-spaced caps needs 104, and every row widens
                   together so the values still start on one line. */
                <div
                  key={t}
                  style={{ display: 'grid', gridTemplateColumns: `${settings.whatsapp ? 104 : 72}px 1fr`, gap: 16 }}
                >
                  <Eyebrow tone="muted" style={{ paddingTop: 4 }}>
                    {t}
                  </Eyebrow>
                  <span>{b}</span>
                </div>
              ))}
            </div>
            <Divider variant="gold" style={{ margin: '36px 0' }} />
            <p style={{ color: 'var(--text-muted)' }}>
              Departures are small and few. If you have a date in mind, tell us and we will build the journey
              around it. No deposit, no obligation. Just a reply.
            </p>
          </div>

          <EnquiryForm
            source="trip-detail"
            fixedTrip={{ slug: trip.slug, title: trip.title }}
            departures={trip.departures}
            renderedAt={Date.now()}
          />
        </div>
      </Section>

      {/**
        * The band above the itinerary, as the office wrote it.
        *
        * Was a photograph of four travellers on a ridge and a paragraph about
        * pace, typed in here, on every journey — including the trek that walks
        * for eight days and the festival journey that hardly walks at all.
        *
        * `trip.trail` is null when the office switched the band off, chose no
        * photograph or wrote nothing; the provider decides that, so there is
        * no emptiness test here. `height` stays in the page because it is the
        * design's measurement of this band, not a thing to edit.
        */}
      {trip.trail && (
        <BandLink
          href="/trips"
          src={trip.trail.image}
          alt={trip.trail.imageAlt ?? ''}
          height="80vh"
          eyebrow={trip.trail.eyebrow ?? undefined}
          title={trip.trail.title ?? undefined}
          body={trip.trail.body ?? undefined}
        />
      )}

      <Section id="itinerary">
        <Reveal>
          <Centered eyebrow="Itinerary" title="Your days, one by one" />
        </Reveal>
        <TripItinerary days={trip.itinerary} />

        {/**
         * The route, as the office's own drawing.
         *
         * Under the itinerary rather than beside it: on a phone a map beside
         * eleven days of copy is a map nobody scrolls back up to, and this is
         * the point at which somebody has just read where they are going.
         */}
        {trip.routeMap && (
          <Reveal>
            <figure style={{ margin: 'var(--space-9) auto 0', maxWidth: 900 }}>
              <Image
                src={trip.routeMap}
                alt={trip.routeMapAlt ?? `The route of ${trip.title}, drawn on a map`}
                width={1600}
                height={1000}
                sizes="(max-width: 900px) 100vw, 900px"
                style={{ width: '100%', height: 'auto', borderRadius: 'var(--radius-sm)' }}
              />
            </figure>
          </Reveal>
        )}

        {/**
         * The walking profile.
         *
         * Drawn as a definition list rather than a chart: it is eight to twelve
         * numbers, a chart of that many points is a picture of a table, and a
         * table is something a screen reader can read out.
         */}
        {trip.elevationProfile.length > 0 && (
          <Reveal>
            <div style={{ margin: 'var(--space-9) auto 0', maxWidth: 820 }}>
              <h3
                style={{
                  fontSize: 'var(--text-label)',
                  letterSpacing: 'var(--tracking-label)',
                  textTransform: 'uppercase',
                  color: 'var(--text-muted)',
                  marginBottom: 16,
                }}
              >
                Where you sleep, and how high
              </h3>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <tbody>
                  {trip.elevationProfile.map((point) => (
                    <tr
                      key={`${point.day}-${point.label}`}
                      style={{ borderBottom: '1px solid var(--border-hairline)' }}
                    >
                      <th
                        scope="row"
                        style={{
                          textAlign: 'left',
                          fontWeight: 400,
                          padding: '10px 0',
                          width: '5em',
                          color: 'var(--text-muted)',
                        }}
                      >
                        Day {point.day}
                      </th>
                      <td style={{ padding: '10px 0' }}>{point.label}</td>
                      <td
                        style={{
                          padding: '10px 0',
                          textAlign: 'right',
                          whiteSpace: 'nowrap',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {point.metres.toLocaleString('en-GB')} m
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>
        )}
      </Section>

      <KeraRule />

      <Section id="included" num="03" eyebrow="Included">
        <div
          className="lp-two-col"
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)',
            gap: 'var(--space-10)',
            marginTop: 'var(--space-8)',
          }}
        >
          <div>
            <h3 style={{ fontSize: 'var(--text-h3)', marginBottom: 28 }}>What is included</h3>
            <List items={trip.included} mark="yes" />
          </div>
          <div>
            <h3 style={{ fontSize: 'var(--text-h3)', marginBottom: 28 }}>What is not</h3>
            <List items={trip.excluded} mark="no" />
          </div>
        </div>
      </Section>

      {/**
       * The film, where there is one.
       *
       * After the gallery: somebody who has read the itinerary and looked at
       * the photographs is the person who will watch it, and a film above the
       * fold is a film that loads for everybody who does not.
       */}
      {trip.videoUrl && (
        <Section>
          <Reveal>
            <div style={{ maxWidth: 900, margin: '0 auto' }} className="lp-prose">
              <VideoEmbed url={trip.videoUrl} title={`${trip.title} — a film`} />
            </div>
          </Reveal>
        </Section>
      )}

      {showGallery && (
        <Section id="gallery" style={{ paddingTop: 0 }}>
          <Reveal>
            <Centered eyebrow="Photographs" title="What the days look like" />
          </Reveal>
          <div style={{ maxWidth: 'var(--container)', margin: 'var(--space-8) auto 0' }}>
            <TripGallery photos={galleryPhotos} title={trip.title} />
          </div>
        </Section>
      )}

      <Section id="essential" style={{ paddingTop: 0 }}>
        <Reveal>
          <Centered eyebrow="Questions" title="Essential information" />
        </Reveal>
        <Reveal delay={300}>
          <div style={{ marginTop: 'var(--space-8)' }}>
            <TripFaq items={trip.faq} groups={trip.faqGroups} />
          </div>
        </Reveal>
      </Section>

      <KeraRule />

      <Section id="reflections" num="04" eyebrow="Reflections">
        <div
          className="lp-two-col"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 'var(--space-9)',
            marginTop: 'var(--space-8)',
          }}
        >
          {reflections.map((r, i) => (
            <Reveal key={r.id} delay={i * 320}>
              <Reflection quote={r.quote} name={r.name} detail={r.detail} />
            </Reveal>
          ))}
        </div>
        <Reveal delay={400}>
          <div
            style={{
              marginTop: 'var(--space-9)',
              display: 'flex',
              gap: 24,
              alignItems: 'center',
              flexWrap: 'wrap',
            }}
          >
            <Button href="/contact">Begin a conversation</Button>
            <span style={{ fontSize: 'var(--text-small)', color: 'var(--text-muted)' }}>
              From {fmt.price(trip)} per adult
            </span>
          </div>
        </Reveal>
      </Section>

      <TripRelated trip={trip} copy={settings.journeyBands} />
    </main>
  )
}
