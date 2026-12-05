import 'server-only';

import type { NoticeFrequency } from '@prisma/client';
import type { ApiNoticeFrequency, ApiPopupTiming, ApiStripColours } from '@lotuspeak/api-contracts';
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

/* -------------------------------------------------------------------------- */
/*  The departures strip                                                       */
/* -------------------------------------------------------------------------- */

/** `#0c3e5c`. Six digits only: what `<input type="color">` gives and the site can trust in a style. */
const HEX = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, 'A colour as #rrggbb.')
  .transform((value) => value.toLowerCase());

export const departuresStripSchema = z.object({
  enabled: z.boolean(),
  /** POPUP: the departures marked “Show in the pop-up”. ALL: every upcoming one. */
  source: z.enum(['POPUP', 'ALL']),
  /** The chip at the start of the strip. */
  label: z.string().trim().min(1, 'Give the strip a label.').max(24),
  /** The link at its end, to the Upcoming trips page. */
  linkLabel: z.string().trim().min(1, 'Give the link some words.').max(24),
  /** Null is the design's own colour for that part. */
  background: HEX.nullable(),
  text: HEX.nullable(),
  accent: HEX.nullable(),
});

export type DeparturesStripInput = z.infer<typeof departuresStripSchema>;

const STRIP_KEY = { group: 'popups', key: 'departuresStrip' } as const;

/**
 * On until the office says otherwise, drawing every upcoming departure, in
 * the design's colours. It shows nothing while there is nothing upcoming, so
 * a fresh install with no dates has no strip either.
 */
export const STRIP_DEFAULT: DeparturesStripInput = {
  enabled: true,
  source: 'ALL',
  label: 'Upcoming trips',
  linkLabel: 'All dates',
  background: null,
  text: null,
  accent: null,
};

/** The strip's settings, as stored; a value that does not parse is the default. */
export async function readDeparturesStrip(): Promise<DeparturesStripInput> {
  const row = await db.setting.findUnique({ where: { group_key: STRIP_KEY } });
  const parsed = departuresStripSchema.safeParse(row?.value);
  return parsed.success ? parsed.data : STRIP_DEFAULT;
}

export async function saveDeparturesStrip(value: DeparturesStripInput): Promise<void> {
  await db.setting.upsert({
    where: { group_key: STRIP_KEY },
    create: { ...STRIP_KEY, value },
    update: { value },
  });
}

export function stripColoursToWire(value: DeparturesStripInput): ApiStripColours {
  return { background: value.background, text: value.text, accent: value.accent };
}
