import 'server-only';

import type { NoticeFrequency } from '@prisma/client';
import type { ApiNoticeFrequency, ApiPopupTiming } from '@lotuspeak/api-contracts';
import { z } from 'zod';

import { db } from '@/lib/db';

/** The database's spelling and the wire's. Total both ways, so a fifth is a compile error. */
export const FREQUENCY_TO_WIRE: Record<NoticeFrequency, ApiNoticeFrequency> = {
  ONCE: 'once',
  SESSION: 'session',
  DAILY: 'daily',
  ALWAYS: 'always',
};

/** A minute is the most any pop-up waits: by then the visitor has left or settled. */
export const MAX_DELAY_SECONDS = 60;

export const popupTimingSchema = z.object({
  frequency: z.enum(['ONCE', 'SESSION', 'DAILY', 'ALWAYS']),
  delaySeconds: z.number().int().min(0).max(MAX_DELAY_SECONDS),
});

export type PopupTimingInput = z.infer<typeof popupTimingSchema>;

const KEY = { group: 'popups', key: 'departures' } as const;
const DEFAULT: PopupTimingInput = { frequency: 'ONCE', delaySeconds: 3 };

/**
 * The departures pop-up's timing, as stored.
 *
 * A setting rather than columns, because the pop-up is not a row: it is the
 * departures the office switched into it. Parsed on the way out as every Json
 * column is — a hand-edited value that does not parse is the default, not an
 * error on every page of the site.
 */
export async function readDeparturesPopup(): Promise<PopupTimingInput> {
  const row = await db.setting.findUnique({ where: { group_key: KEY } });
  const parsed = popupTimingSchema.safeParse(row?.value);
  return parsed.success ? parsed.data : DEFAULT;
}

export async function saveDeparturesPopup(value: PopupTimingInput): Promise<void> {
  await db.setting.upsert({
    where: { group_key: KEY },
    create: { ...KEY, value },
    update: { value },
  });
}

export function timingToWire(value: PopupTimingInput): ApiPopupTiming {
  return { frequency: FREQUENCY_TO_WIRE[value.frequency], delaySeconds: value.delaySeconds };
}
