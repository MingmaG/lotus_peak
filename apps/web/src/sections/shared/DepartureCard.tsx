'use client'

import Image from 'next/image'
import Link from 'next/link'
import { Button, Eyebrow } from '@/design-system'
import type { BannerImage, Departure, DepartureGuide } from '@/content/types'
import { STATUS_WORD, canRegister, departureDates, registerHref, usd } from '@/lib/departures'

/**
 * One dated departure: the photograph, the dates, the guide, the price and a
 * Register button.
 *
 * Drawn in two places — the coming-departures pop-up and a journey page's list
 * of dates — and the same component in both, so the two cannot disagree about
 * what a departure says or when it stops taking registrations.
 *
 * Register goes to the journey's own page, to its enquiry form, with this date
 * already chosen there. It is not a second form: a registration is an enquiry
 * with a date on it, and the traveller can still change the date, or choose
 * none, beside everything the page says about the journey. The photograph and
 * the title go to the same page's list of dates.
 */
export function DepartureCard({
  departure,
  trip,
  image,
  now,
  showTrip = true,
  slide = false,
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
  /** Before leaving for the journey's page — the pop-up closes itself here. */
  onRegister?: () => void
  /**
   * A slide in the coming-departures carousel: photograph beside the words on
   * the carousel's blue ground, so a date is one short row rather than a tall
   * card. Same facts, same Register link — only the drawing differs.
   */
  slide?: boolean
}) {
  const open = canRegister(departure, now)
  const status = STATUS_WORD[departure.status]
  const words = departure.summary ?? (showTrip ? trip.excerpt : null)
  const dates = departureDates(departure)

  return (
    <article
      className={['lp-departure', slide && 'lp-departure--slide', slide && image && 'lp-departure--photo']
        .filter(Boolean)
        .join(' ')}
      aria-label={`${trip.title}, ${dates}`}>
      {image && (
        <DatesLink show={showTrip} slug={trip.slug} onClick={onRegister} className="lp-departure-photo">
          <Image
            src={image.src}
            alt={image.alt ?? ''}
            aria-hidden={image.alt ? undefined : true}
            fill
            sizes={slide ? '(max-width: 720px) 90vw, 300px' : '(max-width: 720px) 100vw, 360px'}
            style={{
              objectFit: 'cover',
              objectPosition: `${Math.round(image.focal[0] * 100)}% ${Math.round(image.focal[1] * 100)}%`,
            }}
          />
        </DatesLink>
      )}

      <div className="lp-departure-body">
        <Eyebrow tone={slide ? 'inverse' : 'accent'}>{dates}</Eyebrow>

        {showTrip && (
          <h3 className="lp-departure-title">
            <DatesLink show slug={trip.slug} onClick={onRegister} className="lp-departure-title-link">
              {trip.title}
            </DatesLink>
          </h3>
        )}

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
              variant={slide ? 'inverse' : 'outline'}
              href={registerHref(trip.slug, departure.id)}
              onClick={() => onRegister?.()}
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
 * The journey's list of dates, from a card drawn somewhere else. On the
 * journey's own page the card is already in that list, so it is not a link.
 */
function DatesLink({
  show,
  slug,
  onClick,
  className,
  children,
}: {
  show: boolean
  slug: string
  onClick?: () => void
  className: string
  children: React.ReactNode
}) {
  if (!show) return <div className={className}>{children}</div>
  return (
    <Link href={`/trips/${slug}#departures`} onClick={onClick} className={className}>
      {children}
    </Link>
  )
}

/**
 * Who leads it: their portrait and their name, and nothing else. Everything
 * about them is on their own page, one tap away — the card is about the date.
 * Nothing at all when the office chose nobody: an empty "to be confirmed"
 * reads as a departure that is not ready.
 */
function Guide({ guide }: { guide: DepartureGuide }) {
  const first = guide.name.split(' ')[0] ?? guide.name
  const portrait = guide.photo ? (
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
  )
  const line = <span className="lp-departure-guide-name">Guided by {guide.name}</span>

  return (
    <div className="lp-departure-guide">
      {guide.href ? (
        <Link
          href={guide.href}
          className="lp-departure-guide-row lp-departure-guide-link"
          aria-label={`Guided by ${guide.name}. About ${first}`}
        >
          {portrait}
          {line}
        </Link>
      ) : (
        <div className="lp-departure-guide-row">
          {portrait}
          {line}
        </div>
      )}
    </div>
  )
}
