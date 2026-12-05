'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as React from 'react';
import { toast } from 'sonner';

import { PopupTimingFields, type Frequency } from '@/components/notices/popup-timing';
import { Button } from '@/components/ui/button';
import { apiGet, apiPut } from '@/lib/api-client';

interface Timing {
  frequency: Frequency;
  delaySeconds: number;
}

/**
 * The departures pop-up's timing, above the list of departures it draws from.
 *
 * Here rather than under Settings because this is where the office decides
 * which departures go in it ("Show in the pop-up" on each one); the pop-up
 * itself has no row to edit. It is first in the website's pop-up queue; the
 * pop-up banners follow it, in the order of the Banners list.
 */
export function DeparturesPopupCard({ canWrite }: { canWrite: boolean }) {
  const client = useQueryClient();
  const { data } = useQuery<{ item: Timing }>({
    queryKey: ['departures-popup'],
    queryFn: () => apiGet('/api/departures/popup'),
  });
  const [form, setForm] = React.useState<Timing | null>(null);
  React.useEffect(() => {
    if (data && form === null) setForm(data.item);
  }, [data, form]);

  const save = useMutation({
    mutationFn: () => apiPut('/api/departures/popup', form),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['departures-popup'] });
      toast.success('Saved');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (!form) return null;
  const changed =
    data && (data.item.frequency !== form.frequency || data.item.delaySeconds !== form.delaySeconds);

  return (
    <section className="rounded-lg border bg-card p-4 sm:p-5">
      <div className="mb-4">
        <h2 className="text-sm font-medium">The departures pop-up</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Offers the departures marked “Show in the pop-up”. It opens first; pop-up banners follow it, one after
          another, in the order of the Banners list.
        </p>
      </div>
      <PopupTimingFields
        frequency={form.frequency}
        delaySeconds={form.delaySeconds}
        disabled={!canWrite}
        onChange={(next) => setForm((current) => (current ? { ...current, ...next } : current))}
      />
      {canWrite && (
        <div className="mt-4 flex justify-end">
          <Button size="sm" disabled={!changed || save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? 'Saving' : 'Save'}
          </Button>
        </div>
      )}
    </section>
  );
}
