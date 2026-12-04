import { upcomingDepartures } from '@/server/services/public-site';
import { ok, publicRoute } from '@/lib/api/public';

export const dynamic = 'force-dynamic';

/**
 * Every departure still to come, with its journey and its guide — the
 * website's Departures page. The pop-up's few ride on `/api/public/site`.
 */
export const GET = publicRoute('/api/public/site/departures', async () => ok(await upcomingDepartures()));
