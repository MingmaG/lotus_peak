import 'server-only';

import { db } from '@/lib/db';

/**
 * The people a departure can be led by, for the editor's list.
 *
 * Everyone not deleted, unpublished included and marked as such: the office
 * may assign a new guide before their profile is ready, and the website simply
 * names nobody until it is.
 */
export async function guideOptions() {
  const rows = await db.person.findMany({
    where: { deletedAt: null },
    orderBy: { sortOrder: 'asc' },
    select: { id: true, name: true, role: true, status: true },
  });
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    role: row.role,
    published: row.status === 'PUBLISHED',
  }));
}
