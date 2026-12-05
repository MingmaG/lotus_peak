import 'server-only';

import type { Prisma } from '@prisma/client';

import { db } from '@/lib/db';
import { toSlug, uniqueSlug } from '@/lib/slug';
import { changeSlug } from './publish';
import type { personSchema } from '@/server/validators/catalogue';
import type { z } from 'zod';

type PersonInput = z.infer<typeof personSchema>;

/**
 * What the People screen needs of a row: everything, so the editor can be
 * opened from the list without a second request (see `CatalogueEditor`).
 */
export const PERSON_EDITOR_INCLUDE = {
  gallery: { orderBy: { sortOrder: 'asc' }, include: { media: true } },
  credentials: { orderBy: { sortOrder: 'asc' }, include: { image: true } },
} satisfies Prisma.PersonInclude;

/** A slug nobody else has, from what the office typed or from the name. */
export async function freePersonSlug(desired: string, exceptId?: string): Promise<string> {
  const rows = await db.person.findMany({
    where: exceptId ? { id: { not: exceptId } } : undefined,
    select: { slug: true },
  });
  return uniqueSlug(desired, rows.map((row) => row.slug));
}

/**
 * The slug on an edit. Unchanged costs nothing; a change writes a 301 from
 * the old page, because a guide's page is the link the office has already sent
 * to travellers.
 */
export async function movePersonSlug(args: {
  id: string;
  currentSlug: string;
  currentHistory: string[];
  desired: string | undefined;
}): Promise<{ slug: string; slugHistory: string[] } | Record<string, never>> {
  if (args.desired === undefined || toSlug(args.desired) === args.currentSlug) return {};
  const free = await freePersonSlug(args.desired, args.id);
  return changeSlug({
    entity: 'person',
    currentSlug: args.currentSlug,
    nextSlug: free,
    currentHistory: args.currentHistory,
    pathPrefix: '/about/team',
  });
}

/**
 * The gallery and the credentials, replaced whole.
 *
 * Inside the caller's transaction, so a save that fails halfway leaves the
 * person as they were rather than with half a gallery. Replacing rather than
 * diffing is what an itinerary does too: the lists are short, nothing else
 * points at a credential row, and "the list on the screen is the list" is the
 * only rule the office has to know.
 */
export async function replacePersonChildren(
  tx: Prisma.TransactionClient,
  personId: string,
  body: Pick<Partial<PersonInput>, 'galleryIds' | 'credentials'>,
): Promise<void> {
  if (body.galleryIds !== undefined) {
    await tx.personGalleryItem.deleteMany({ where: { personId } });
    const ids = [...new Set(body.galleryIds)];
    if (ids.length > 0) {
      await tx.personGalleryItem.createMany({
        data: ids.map((mediaId, sortOrder) => ({ personId, mediaId, sortOrder })),
      });
    }
  }

  if (body.credentials !== undefined) {
    await tx.personCredential.deleteMany({ where: { personId } });
    if (body.credentials.length > 0) {
      await tx.personCredential.createMany({
        data: body.credentials.map((credential, sortOrder) => ({
          personId,
          kind: credential.kind,
          title: credential.title,
          issuer: credential.issuer || null,
          year: credential.year ?? null,
          note: credential.note || null,
          imageId: credential.imageId ?? null,
          sortOrder,
        })),
      });
    }
  }
}
