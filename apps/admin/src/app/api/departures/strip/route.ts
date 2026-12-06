import { route } from '@/lib/api/handler';
import {
  departuresStripSchema,
  readDeparturesStrip,
  saveDeparturesStrip,
  type DeparturesStripInput,
} from '@/server/services/popups';
import { revalidateFor } from '@/server/services/revalidate';

/** The upcoming-trips strip at the top of every page: on or off, its words and colours. */
export const GET = route({
  permission: 'departures.read',
  handler: async () => ({ item: await readDeparturesStrip() }),
});

export const PUT = route<DeparturesStripInput>({
  permission: 'departures.write',
  schema: departuresStripSchema,
  handler: async ({ body, audit }) => {
    await saveDeparturesStrip(body);
    audit({ action: 'UPDATE', entity: 'setting', entityLabel: 'upcoming trips strip' });
    /* `departure` sends `site`, which is where the strip is read from. */
    return { item: body, revalidated: await revalidateFor('departure') };
  },
});
