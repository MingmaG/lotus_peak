'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import { Button, Disclosure, Eyebrow } from '@/design-system'
import type { BannerImage, Departure, DepartureGuide } from '@/content/types'
import { STATUS_WORD, canRegister, departureDates, languageList, usd } from '@/lib/departures'
import { useInquiry } from './SiteChrome'

/**
 * One dated departure: the photograph, the dates, the guide, the price and a
 * Register button.
 *
 * Drawn in two places — the coming-departures pop-up and a journey page's list
 * of dates — and the same component in both, so the two cannot disagree about
 * what a departure says or when it stops taking registrations.
 *
 * Register opens the site's one enquiry drawer with the journey and the date
 * already chosen. It is not a second form: a registration is an enquiry with a
 * date on it, and the office answers it from the same screen as every other.
 */
export function DepartureCard({
  departure,
  trip,
  image,
  now,
  showTrip = true,
  onRegister,
}: {
  departure: Departure
  trip: { slug: string; title: string; excerpt: string; regions: string[]; durationDays: number }
  /** The departure's own photograph, or the journey's. Null draws none. */
  image: BannerImage | null
  /** The visitor's clock — see `useNoticeClock`. */
  now: number
  /** Off on the journey's own page, where the title is already the page. */
  showTrip?: boolean
  /** Before the drawer opens — the pop-up closes itself here. */
  onRegister?: () => void
}) {
  const { register } = useInquiry()
  const open = canRegister(departure, now)
  const status = STATUS_WORD[departure.status]
  const words = departure.summary ?? (showTrip ? trip.excerpt : null)
  const dates = departureDates(departure)

  return (
    <article className="lp-departure" aria-label={`${trip.title}, ${dates}`}>
      {image && (
        <div className="lp-departure-photo">
          <Image
            src={image.src}
            alt={image.alt ?? ''}
            aria-hidden={image.alt ? undefined : true}
            fill
            sizes="(max-width: 720px) 100vw, 360px"
            style={{
              objectFit: 'cover',
              objectPosition: `${Math.round(image.focal[0] * 100)}% ${Math.round(image.focal[1] * 100)}%`,
            }}
          />
        </div>
      )}

      <div className="lp-departure-body">
        <Eyebrow>{dates}</Eyebrow>

        {showTrip && <h3 className="lp-departure-title">{trip.title}</h3>}

        <p className="lp-departure-meta">
          {[showTrip ? trip.regions.join(' · ') : null, `${trip.durationDays} days`, status]
            .filter(Boolean)
            .join(' · ')}
        </p>

        {words && <p className="lp-departure-words">{words}</p>}
        {departure.note && <p className="lp-departure-note">{departure.note}</p>}

        {departure.guide && <Guide guide={departure.guide} />}

        <div className="lp-departure-foot">
          {/* The panel's form starts a new departure at 0, and one saved
              without a price would otherwise read "US$ 0" — free. No price
              is better than a wrong one; the enquiry is where it is settled. */}
          {departure.priceUsd > 0 ? (
            <p className="lp-departure-price">
              {departure.wasPriceUsd !== null && departure.wasPriceUsd > departure.priceUsd && (
                <>
                  <s>{usd(departure.wasPriceUsd)}</s>{' '}
                </>
              )}
              <span>{usd(departure.priceUsd)}</span>
              <span className="lp-departure-per"> per person</span>
            </p>
          ) : (
            <span aria-hidden="true" />
          )}
          {open ? (
            /* Outline on every card. Filling only the first one made the cards
               in a row disagree for no reason a visitor could see, and filling
               all of them would break the design's one filled button per section. */
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                onRegister?.()
                register({ tripSlug: trip.slug, tripTitle: trip.title, departure })
              }}
              aria-label={`Register for ${trip.title}, ${dates}`}
            >
              Register now
            </Button>
          ) : (
            /* Said, rather than a disabled button: a greyed-out button reads as
               something broken, and there is nothing here to press. */
            <p className="lp-departure-closed">Registration closed</p>
          )}
        </div>
      </div>
    </article>
  )
}

/**
 * Who leads it: a portrait, a name, a role and the languages they guide in,
 * with the biography a tap away. Nothing at all when the office chose nobody —
 * an empty "to be confirmed" reads as a departure that is not ready.
 */
function Guide({ guide }: { guide: DepartureGuide }) {
  const [open, setOpen] = useState(false)
  const languages = languageList(guide.languages)
  const first = guide.name.split(' ')[0] ?? guide.name

  return (
    <div className="lp-departure-guide">
      <div className="lp-departure-guide-row">
        {guide.photo ? (
          <span className="lp-departure-portrait">
            <Image
              src={guide.photo.src}
              /* The name is beside it; a description would be read twice. */
              alt=""
              aria-hidden
              fill
              sizes="48px"
              style={{
                objectFit: 'cover',
                objectPosition: `${Math.round(guide.photo.focal[0] * 100)}% ${Math.round(guide.photo.focal[1] * 100)}%`,
              }}
            />
          </span>
        ) : (
          <span className="lp-departure-portrait lp-departure-initial" aria-hidden>
            {first.charAt(0)}
          </span>
        )}
        <div style={{ minWidth: 0 }}>
          <p className="lp-departure-guide-name">
            Guided by{' '}
            {guide.href ? (
              <Link href={guide.href} className="lp-team-name">
                {guide.name}
              </Link>
            ) : (
              guide.name
            )}
          </p>
          {(guide.role || languages) && (
            <p className="lp-departure-guide-meta">
              {[guide.role, languages].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>
      </div>
      {guide.bio && (
        <Disclosure
          open={open}
          onToggle={() => setOpen((v) => !v)}
          variant="inline"
          labels={[`About ${first}`, `Less about ${first}`]}
          summary={null}
        >
          {/* Only while open. Folded, the panel is still laid out at no
              height, and a link in the biography would take a Tab stop
              nobody can see — inside a pop-up that traps focus. */}
          {open && (
            <div
              className="lp-prose lp-prose-compact lp-departure-bio"
              dangerouslySetInnerHTML={{ __html: guide.bio }}
            />
          )}
        </Disclosure>
      )}
    </div>
  )
}
