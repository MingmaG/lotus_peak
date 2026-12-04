'use client'

import { useMemo } from 'react'
import type { Departure, NoticeSchedule } from '@/content/types'
import { departureDates, stillAhead } from '@/lib/departures'
import { useNoticeClock } from '@/lib/notices'
import { Eyebrow } from '@/design-system'

/**
 * The journey's next date, beside its price — so somebody reading "At a
 * glance" learns there are set dates without scrolling to the foot of the
 * page, where they are listed in full.
 *
 * A client component for the reason the list below is one: the page may have
 * been built before a date left, and this must stop naming it when it has.
 * Says the next date that is still ahead and how many follow — never how many
 * places are left; that is the design's one rule about urgency.
 */
export function NextDeparture({ departures, renderedAt }: { departures: Departure[]; renderedAt: number }) {
  const schedules = useMemo<NoticeSchedule[]>(
    () => departures.map((d) => ({ startsAt: null, endsAt: d.startDate, showOn: [], hideOn: [] })),
    [departures],
  )
  const now = useNoticeClock(renderedAt, schedules)
  const ahead = departures.filter((d) => stillAhead(d, now))
  if (ahead.length === 0) return null

  const next = ahead[0]!
  const more = ahead.length - 1

  return (
    <div className="lp-next-departure">
      <Eyebrow>Upcoming trips</Eyebrow>
      <p className="lp-next-departure-date">{departureDates(next)}</p>
      <p className="lp-next-departure-meta">
        {next.guide ? `Guided by ${next.guide.name}` : 'A small group, on a set date'}
        {more > 0 && ` · and ${more} more ${more === 1 ? 'date' : 'dates'}`}
      </p>
      <a href="#departures" className="lp-next-departure-link">
        {ahead.length === 1 ? 'See the date and register' : 'See the dates and register'} ↓
      </a>
    </div>
  )
}
