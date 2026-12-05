import { fmt, type Departure, type DepartureStatus, type UpcomingDeparture } from '@/content/types'

/**
 * How a departure reads, and whether it can still be had.
 *
 * Shared by the pop-up, a journey page's list of dates and the registration
 * drawer, so all three say the same dates the same way and stop offering a
 * departure at the same moment.
 */

/**
 * "12–24 October 2027", "28 September – 9 October 2027",
 * "29 December 2027 – 8 January 2028".
 *
 * Built on `fmt.date`, which reads the calendar date off the ISO string rather
 * than through `toLocaleDateString` — the server and the browser would format
 * that differently, and the page would fail to hydrate.
 */
export function departureDates(d: Pick<Departure, 'startDate' | 'endDate'>): string {
  const [start, end] = [fmt.date(d.startDate), fmt.date(d.endDate)]
  const [sd, sm, sy] = start.split(' ')
  const [ed, em, ey] = end.split(' ')
  if (sy !== ey) return `${start} – ${end}`
  if (sm !== em) return `${sd} ${sm} – ${end}`
  return `${sd}–${ed} ${em} ${ey}`
}

/**
 * Whether a Register button belongs on it, now.
 *
 * The panel's half is `registrationOpen`. The date is checked here, against
 * the visitor's clock, because this page may have been built before the
 * departure left. The panel refuses a late one either way; this is so nobody
 * fills in a form only to be told so.
 */
export function canRegister(d: Pick<Departure, 'registrationOpen' | 'startDate'>, now: number): boolean {
  return d.registrationOpen && Date.parse(d.startDate) > now
}

/** Still worth listing: not cancelled, not yet left. A closed one is listed, without a button. */
export function stillAhead(d: Pick<Departure, 'status' | 'startDate'>, now: number): boolean {
  return d.status !== 'cancelled' && Date.parse(d.startDate) > now
}

/**
 * The status as a word, or nothing for an ordinary open date.
 *
 * Never a count. The design has no urgency in it; "few places" is the
 * office's own word for it, and the most the site will say.
 */
export const STATUS_WORD: Record<DepartureStatus, string | null> = {
  open: null,
  guaranteed: 'Guaranteed to run',
  'few-places': 'Few places',
  /* Said once, at the card's foot, where the button would have been. */
  closed: null,
  cancelled: null,
}

export function usd(amount: number): string {
  return `US$ ${amount.toLocaleString('en-GB')}`
}

/** "English, Dzongkha and Nepali". */
export function languageList(languages: string[]): string {
  if (languages.length < 2) return languages[0] ?? ''
  return `${languages.slice(0, -1).join(', ')} and ${languages[languages.length - 1]}`
}

/**
 * Where a Register button goes: the journey's own page, its enquiry form, with
 * this date chosen. The page is prerendered, so the date travels in the query
 * and the form reads it in the browser.
 */
export function registerHref(tripSlug: string, departureId: string): string {
  return `/trips/${tripSlug}?departure=${encodeURIComponent(departureId)}#enquiry`
}

/**
 * The line a journey's card carries on its photograph when it has set dates:
 * "Set departure · 4 Oct 2027", or "3 set departures · next 4 Oct 2027".
 *
 * From the same list the Upcoming trips page and the pop-up read, so the
 * three agree. Only dates still open for registration count; a card is an
 * invitation, and a full departure is not one.
 */
export function departureNote(
  slug: string,
  departures: Pick<UpcomingDeparture, 'registrationOpen' | 'startDate' | 'trip'>[],
): string | undefined {
  const starts = departures
    .filter((d) => d.registrationOpen && d.trip.slug === slug)
    .map((d) => d.startDate)
    .sort()
  if (starts.length === 0) return undefined
  const next = fmt.date(starts[0]!)
  return starts.length === 1 ? `Set departure · ${next}` : `${starts.length} set departures · next ${next}`
}
