import 'server-only';

import type { ApiMotion } from '@lotuspeak/api-contracts';
import { z } from 'zod';

import { db } from '@/lib/db';

/**
 * Bounds that keep the site usable whatever is typed. Under 0.2 s an
 * appearance is a flicker; over 4 s a visitor is waiting for the words. A
 * glide under half a second is a jump, which is what it replaced.
 */
export const motionSchema = z.object({
  revealSeconds: z.number().min(0.2).max(4),
  staggerPercent: z.number().int().min(0).max(100),
  glideSeconds: z.number().min(0.5).max(5),
});

export type MotionInput = z.infer<typeof motionSchema>;

const KEY = { group: 'website', key: 'motion' } as const;

/**
 * Brisker than the design's own 1.8 s and full stagger, which read as a slow
 * site: words still arriving after the visitor had started to scroll on.
 */
export const DEFAULT_MOTION: MotionInput = { revealSeconds: 0.9, staggerPercent: 50, glideSeconds: 1.6 };

/** Parsed on the way out: a hand-edited value that does not parse is the default, not a broken site. */
export async function readMotion(): Promise<MotionInput> {
  const row = await db.setting.findUnique({ where: { group_key: KEY } });
  const parsed = motionSchema.safeParse(row?.value);
  return parsed.success ? parsed.data : DEFAULT_MOTION;
}

export async function saveMotion(value: MotionInput): Promise<void> {
  await db.setting.upsert({
    where: { group_key: KEY },
    create: { ...KEY, value },
    update: { value },
  });
}

export function motionToWire(value: MotionInput): ApiMotion {
  return { ...value };
}
