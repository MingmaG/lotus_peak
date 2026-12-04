import { db } from '@/lib/db';
import { notFound, route } from '@/lib/api/handler';
import { can } from '@/lib/auth/permissions';
import { toCsv } from '@/lib/csv';

/**
 * Who has registered for a departure: the enquiries made about it, and — for
 * somebody who may see them — the bookings on it.
 *
 * Behind `enquiries.read`, because that is what most of it is. Bookings are
 * added only for a holder of `bookings.read`: a booking's row is where the
 * money and the passport numbers are, and a person the office kept off the
 * Bookings screen must not be able to reach it through a departure instead.
 * The passport fields are never in here at all, for anybody — this is a list
 * for getting in touch, not a manifest.
 *
 * `?format=csv` is the same list as a download.
 */
export const GET = route<undefined, { id: string }>({
  permission: 'enquiries.read',
  handler: async ({ params, searchParams, user, audit }) => {
    const departure = await db.departure.findUnique({
      where: { id: params.id },
      include: { trip: { select: { title: true } }, guide: { select: { name: true } } },
    });
    if (!departure) throw notFound('That departure');

    const withBookings = can(user.permissions, 'bookings.read');

    const [enquiries, bookings] = await Promise.all([
      db.enquiry.findMany({
        where: { departureId: departure.id, deletedAt: null },
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          reference: true,
          name: true,
          email: true,
          phone: true,
          country: true,
          adults: true,
          children: true,
          travellers: true,
          message: true,
          status: true,
          createdAt: true,
        },
      }),
      withBookings
        ? db.booking.findMany({
            where: { departureId: departure.id, deletedAt: null },
            orderBy: { createdAt: 'asc' },
            select: {
              id: true,
              reference: true,
              status: true,
              adults: true,
              children: true,
              createdAt: true,
              customer: { select: { name: true, email: true, phone: true, country: true } },
            },
          })
        : Promise.resolve(null),
    ]);

    const label = `${departure.trip.title} — ${departure.startDate.toISOString().slice(0, 10)}`;

    if (searchParams.get('format') === 'csv') {
      const rows = [
        ...enquiries.map((row) => [
          'Enquiry',
          row.reference,
          row.name,
          row.email,
          row.phone,
          row.country,
          row.adults ?? row.travellers,
          row.children,
          row.status,
          row.createdAt.toISOString(),
          row.message,
        ]),
        ...(bookings ?? []).map((row) => [
          'Booking',
          row.reference,
          row.customer.name,
          row.customer.email,
          row.customer.phone,
          row.customer.country,
          row.adults,
          row.children,
          row.status,
          row.createdAt.toISOString(),
          null,
        ]),
      ];
      const csv = toCsv(
        [
          'Kind',
          'Reference',
          'Name',
          'Email',
          'Telephone',
          'Country',
          'Adults',
          'Children',
          'Status',
          'Received',
          'Message',
        ],
        rows,
      );

      /* A list of people's contact details leaving the building is worth a
         line in the log, as every other export is. */
      audit({ action: 'EXPORT', entity: 'departure', entityId: departure.id, entityLabel: label });

      const slug = `${departure.trip.title}-${departure.startDate.toISOString().slice(0, 10)}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      return new Response(csv, {
        headers: {
          'content-type': 'text/csv; charset=utf-8',
          'content-disposition': `attachment; filename="registrations-${slug}.csv"`,
          'cache-control': 'no-store',
        },
      });
    }

    return {
      departure: {
        id: departure.id,
        label,
        guide: departure.guide?.name ?? null,
        placesTotal: departure.placesTotal,
        placesLeft: departure.placesLeft,
      },
      enquiries,
      /* Null, not empty, when this person may not see bookings — the screen
         says "not shown" rather than "none". */
      bookings,
    };
  },
});
