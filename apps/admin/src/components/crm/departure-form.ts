/*
 * The editable shape and its empty starting value, kept out of the editor's
 * 'use client' module on purpose: the `new` route is a Server Component and
 * calls the blank factory. A function exported from a client module is only a
 * reference on the server, and calling it there throws.
 */

import type { PickedMedia } from '@/components/media/media-picker';

export interface DepartureForm {
  id: string | null;
  tripId: string;
  startDate: string;
  endDate: string;
  priceUsd: number;
  placesTotal: string;
  placesLeft: string;
  status: string;
  note: string;
  isFixed: boolean;
  wasPriceUsd: string;
  isPublished: boolean;
  showInPopup: boolean;
  image: PickedMedia | null;
  summary: string;
  /** A person's id, or '' for nobody yet. */
  guideId: string;
}

/** What a departure borrows from its journey until the office says otherwise. */
export interface JourneyDefaults {
  id: string;
  durationDays: number;
  priceFromUsd: number;
}

/**
 * The last day of a journey that starts on `start` and lasts `days` days.
 *
 * Inclusive, as the site prints it: an eleven-day journey starting on the 4th
 * ends on the 14th. Worked in UTC on the `YYYY-MM-DD` string, so a browser
 * east of Greenwich does not move it a day.
 */
export function endFor(start: string, days: number): string {
  const date = new Date(`${start}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return start;
  date.setUTCDate(date.getUTCDate() + Math.max(days, 1) - 1);
  return date.toISOString().slice(0, 10);
}

/**
 * Three months out, with the journey's own length and price. Both are
 * starting points: the office changes either for a departure that differs.
 */
export function blankDeparture(trip: JourneyDefaults | null): DepartureForm {
  const start = new Date();
  start.setMonth(start.getMonth() + 3);
  const startDate = start.toISOString().slice(0, 10);
  return {
    id: null,
    tripId: trip?.id ?? '',
    startDate,
    endDate: endFor(startDate, trip?.durationDays ?? 10),
    priceUsd: trip?.priceFromUsd ?? 0,
    placesTotal: '',
    placesLeft: '',
    status: 'OPEN',
    note: '',
    isFixed: false,
    wasPriceUsd: '',
    isPublished: true,
    showInPopup: false,
    image: null,
    summary: '',
    guideId: '',
  };
}
