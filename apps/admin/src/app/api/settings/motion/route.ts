import { route } from '@/lib/api/handler';
import { motionSchema, readMotion, saveMotion, type MotionInput } from '@/server/services/site-motion';
import { revalidateFor } from '@/server/services/revalidate';

/** How quickly the website moves: words appearing, and the glide to a section. */
export const GET = route({
  permission: 'settings.read',
  handler: async () => ({ item: await readMotion() }),
});

export const PUT = route<MotionInput>({
  permission: 'settings.write',
  schema: motionSchema,
  handler: async ({ body, audit }) => {
    await saveMotion(body);
    audit({ action: 'UPDATE', entity: 'setting', entityLabel: 'website motion' });
    /* `company` sends `site`, which every page's layout reads. */
    return { item: body, revalidated: await revalidateFor('company') };
  },
});
