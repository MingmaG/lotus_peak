import { DepartureEditor } from '@/components/crm/departure-editor';
import { blankDeparture } from '@/components/crm/departure-form';
import { hasPermission, requirePermission } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { guideOptions } from '@/server/services/departure';

export const metadata = { title: 'New · Departures' };
export const dynamic = 'force-dynamic';

export default async function NewDeparturePage() {
  await requirePermission('departures.read');
  const [canWrite, trips, guides] = await Promise.all([
    hasPermission('departures.write'),
    db.trip.findMany({
      where: { deletedAt: null },
      orderBy: { sortOrder: 'asc' },
      select: { id: true, title: true, durationDays: true, priceFromUsd: true },
    }),
    guideOptions(),
  ]);

  return (
    <DepartureEditor
      initial={blankDeparture(trips[0] ?? null)}
      trips={trips}
      guides={guides}
      canWrite={canWrite}
      canDelete={false}
      canSeeRegistrations={false}
    />
  );
}
