import { z } from 'zod';

import { db } from '@/lib/db';
import { notFound, route } from '@/lib/api/handler';
import { publishing, seoColumns } from '@/server/services/catalogue';
import { movePersonSlug, replacePersonChildren } from '@/server/services/person';
import { revalidateFor } from '@/server/services/revalidate';
import { personSchema } from '@/server/validators/catalogue';

const patchSchema = personSchema.partial();

/** An empty string from a cleared field is null; undefined leaves it alone. */
const blankToNull = (value: string | null | undefined) =>
  value === undefined ? undefined : value || null;

export const PATCH = route<z.infer<typeof patchSchema>, { id: string }>({
  permission: 'people.write',
  schema: patchSchema,
  handler: async ({ params, body, audit }) => {
    const before = await db.person.findUnique({ where: { id: params.id } });
    if (!before) throw notFound('That person');

    const slug = await movePersonSlug({
      id: before.id,
      currentSlug: before.slug,
      currentHistory: before.slugHistory,
      desired: body.slug?.trim() || undefined,
    });

    const row = await db.$transaction(async (tx) => {
      const updated = await tx.person.update({
        where: { id: params.id },
        data: {
          ...slug,
          name: body.name,
          role: body.role,
          group: body.group,
          summary: blankToNull(body.summary),
          bio: body.bio,
          photoId: body.photoId === undefined ? undefined : body.photoId,
          hometown: blankToNull(body.hometown),
          since: body.since,
          languages: body.languages,
          specialities: body.specialities,
          showOnAbout: body.showOnAbout,
          socials: body.socials === undefined ? undefined : (body.socials as never),
          sortOrder: body.sortOrder,
          ...seoColumns(body.seo),
          ...publishing({
            next: body.status,
            currentStatus: before.status,
            currentPublishedAt: before.publishedAt,
          }),
        },
      });
      await replacePersonChildren(tx, updated.id, body);
      return updated;
    });

    audit({ action: 'UPDATE', entity: 'person', entityId: row.id, entityLabel: row.name });
    return { item: row, revalidated: await revalidateFor('person') };
  },
});

export const DELETE = route<undefined, { id: string }>({
  permission: 'people.delete',
  handler: async ({ params, audit }) => {
    const row = await db.person.findUnique({ where: { id: params.id } });
    if (!row) throw notFound('That person');
    await db.person.update({
      where: { id: params.id },
      data: { deletedAt: new Date(), status: 'ARCHIVED' },
    });
    audit({ action: 'DELETE', entity: 'person', entityId: row.id, entityLabel: row.name });
    void revalidateFor('person');
    return null;
  },
});
