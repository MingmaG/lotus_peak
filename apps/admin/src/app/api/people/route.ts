import { z } from 'zod';

import { db } from '@/lib/db';
import { route } from '@/lib/api/handler';
import { publishing, reorder, seoColumns } from '@/server/services/catalogue';
import { MEDIA_THUMB } from '@/server/services/resource';
import { serialiseMediaRow } from '@/server/services/media-serialise';
import { revalidateFor } from '@/server/services/revalidate';
import {
  PERSON_EDITOR_INCLUDE,
  freePersonSlug,
  replacePersonChildren,
} from '@/server/services/person';
import { personSchema, reorderSchema } from '@/server/validators/catalogue';

export const GET = route({
  permission: 'people.read',
  handler: async () => {
    const rows = await db.person.findMany({
      where: { deletedAt: null },
      orderBy: [{ group: 'asc' }, { sortOrder: 'asc' }],
      include: {
        photo: MEDIA_THUMB,
        ogImage: MEDIA_THUMB,
        gallery: { ...PERSON_EDITOR_INCLUDE.gallery, include: { media: MEDIA_THUMB } },
        credentials: { ...PERSON_EDITOR_INCLUDE.credentials, include: { image: MEDIA_THUMB } },
      },
    });
    return {
      items: rows.map((row) => ({
        ...row,
        photo: row.photo ? serialiseMediaRow(row.photo) : null,
        ogImage: row.ogImage ? serialiseMediaRow(row.ogImage) : null,
        gallery: row.gallery.map((item) => serialiseMediaRow(item.media)),
        credentials: row.credentials.map((credential) => ({
          ...credential,
          image: credential.image ? serialiseMediaRow(credential.image) : null,
        })),
      })),
    };
  },
});

export const POST = route<z.infer<typeof personSchema>>({
  permission: 'people.write',
  schema: personSchema,
  handler: async ({ body, audit }) => {
    const slug = await freePersonSlug(body.slug?.trim() || body.name);
    const sortOrder = body.sortOrder ?? (await db.person.count());

    const row = await db.$transaction(async (tx) => {
      const created = await tx.person.create({
        data: {
          slug,
          name: body.name,
          role: body.role,
          group: body.group,
          summary: body.summary || null,
          bio: body.bio,
          photoId: body.photoId ?? null,
          hometown: body.hometown || null,
          since: body.since ?? null,
          languages: body.languages,
          specialities: body.specialities,
          showOnAbout: body.showOnAbout,
          socials: body.socials as never,
          sortOrder,
          ...seoColumns(body.seo),
          ...publishing({ next: body.status, currentStatus: 'DRAFT', currentPublishedAt: null }),
        },
      });
      await replacePersonChildren(tx, created.id, body);
      return created;
    });

    audit({ action: 'CREATE', entity: 'person', entityId: row.id, entityLabel: row.name });
    void revalidateFor('person');
    return { item: row };
  },
});

export const PATCH = route<z.infer<typeof reorderSchema>>({
  permission: 'people.write',
  schema: reorderSchema,
  handler: async ({ body, audit }) => {
    await reorder('person', body.ids);
    audit({ action: 'UPDATE', entity: 'person', entityLabel: 'order' });
    void revalidateFor('person');
    return null;
  },
});
