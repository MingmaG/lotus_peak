'use client';

import { useQuery } from '@tanstack/react-query';
import { Download, Users } from 'lucide-react';
import Link from 'next/link';

import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { apiGet } from '@/lib/api-client';
import { formatDate, humanise } from '@/lib/format';

interface Registrations {
  departure: { id: string; label: string; guide: string | null; placesTotal: number | null; placesLeft: number | null };
  enquiries: {
    id: string;
    reference: string;
    name: string;
    email: string;
    phone: string | null;
    adults: number | null;
    children: number | null;
    travellers: string | null;
    status: string;
    createdAt: string;
  }[];
  /** Null when this person may not see bookings. */
  bookings:
    | {
        id: string;
        reference: string;
        status: string;
        adults: number;
        children: number;
        createdAt: string;
        customer: { name: string; email: string };
      }[]
    | null;
}

function party(adults: number | null, children: number | null, fallback?: string | null): string {
  if (adults === null && children === null) return fallback || '—';
  const parts = [`${adults ?? 0} adult${adults === 1 ? '' : 's'}`];
  if (children) parts.push(`${children} child${children === 1 ? '' : 'ren'}`);
  return parts.join(', ');
}

/**
 * Who has registered for this departure.
 *
 * Read from the enquiries and bookings that carry its id — there is no
 * separate list to keep in step. Each row opens the enquiry or booking itself,
 * which is where it is answered; this is the view across them, and the
 * download for the guide's clipboard.
 */
export function DepartureRegistrations({ departureId }: { departureId: string }) {
  const { data, isLoading } = useQuery<Registrations>({
    queryKey: ['departures', departureId, 'registrations'],
    queryFn: () => apiGet(`/api/departures/${departureId}/registrations`),
  });

  const rows = [
    ...(data?.enquiries ?? []).map((row) => ({
      key: `e-${row.id}`,
      href: `/enquiries/${row.id}`,
      kind: 'Enquiry',
      reference: row.reference,
      name: row.name,
      email: row.email,
      party: party(row.adults, row.children, row.travellers),
      status: row.status,
      createdAt: row.createdAt,
    })),
    ...(data?.bookings ?? []).map((row) => ({
      key: `b-${row.id}`,
      href: `/bookings/${row.id}`,
      kind: 'Booking',
      reference: row.reference,
      name: row.customer.name,
      email: row.customer.email,
      party: party(row.adults, row.children),
      status: row.status,
      createdAt: row.createdAt,
    })),
  ];

  return (
    <section className="rounded-lg border bg-card p-5 sm:p-6" aria-labelledby="registrations-heading">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="registrations-heading" className="text-sm font-medium">
            Registrations
          </h2>
          <p className="text-xs text-muted-foreground">
            Enquiries sent from this date’s Register button
            {data?.bookings === null ? '.' : ', and the bookings made on it.'}
            {data?.bookings === null && ' Bookings are not shown to your role.'}
          </p>
        </div>
        {rows.length > 0 && (
          <Button variant="outline" size="sm" asChild>
            {/* A plain link: the session cookie goes with it, and the browser
                does the download. */}
            <a href={`/api/departures/${departureId}/registrations?format=csv`} download>
              <Download className="mr-1.5 size-3.5" />
              Export CSV
            </a>
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-12 w-full rounded-md" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Nobody yet"
          description="Registrations appear here as they arrive, and on the Enquiries screen with everything else."
        />
      ) : (
        <ul className="divide-y rounded-md border">
          {rows.map((row) => (
            <li key={row.key}>
              <Link
                href={row.href}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3 text-left transition-colors hover:bg-muted/40"
              >
                {/* As on the departures list: the name takes the row on a
                    phone, and the rest wraps beneath it. */}
                <div className="min-w-0 basis-full sm:flex-1 sm:basis-auto">
                  <p className="truncate text-sm font-medium">{row.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {row.email} · {row.party}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-xs text-muted-foreground">{row.reference}</span>
                <span className="shrink-0 text-xs">{row.kind}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{humanise(row.status)}</span>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                  {formatDate(row.createdAt)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
