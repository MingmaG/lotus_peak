import { route } from '@/lib/api/handler';
import { popupTimingSchema, readDeparturesPopup, saveDeparturesPopup, type PopupTimingInput } from '@/server/services/popups';
import { revalidateFor } from '@/server/services/revalidate';

/** The departures pop-up's timing: how soon it opens, and how often it comes back. */
export const GET = route({
  permission: 'departures.read',
  handler: async () => ({ item: await readDeparturesPopup() }),
});

export const PUT = route<PopupTimingInput>({
  permission: 'departures.write',
  schema: popupTimingSchema,
  handler: async ({ body, audit }) => {
    await saveDeparturesPopup(body);
    audit({ action: 'UPDATE', entity: 'setting', entityLabel: 'departures pop-up timing' });
    /* `departure` sends `site`, which is where the pop-up reads its timing. */
    return { item: body, revalidated: await revalidateFor('departure') };
  },
});
