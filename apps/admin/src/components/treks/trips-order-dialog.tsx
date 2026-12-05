'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpDown, Loader2 } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';

import { SortableList } from '@/components/shared/sortable-list';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { apiGet, apiPatch } from '@/lib/api-client';

interface OrderRow {
  id: string;
  title: string;
  status: 'DRAFT' | 'SCHEDULED' | 'PUBLISHED' | 'ARCHIVED';
  durationDays: number;
}

/**
 * The order of the journeys on the website.
 *
 * Its own dialog rather than drag handles on the table: the table pages,
 * filters and sorts by price, and an order dragged inside "page two of the
 * drafts, by price" means nothing. Here it is every journey, in the order the
 * site shows them, and nothing else.
 */
export function TripsOrderDialog() {
  const client = useQueryClient();
  const [open, setOpen] = React.useState(false);
  const [rows, setRows] = React.useState<OrderRow[] | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['trips', 'order'],
    queryFn: () =>
      apiGet<{ items: OrderRow[] }>('/api/trips?sort=order&direction=asc&perPage=100'),
    enabled: open,
  });

  /* A fresh copy each time it opens, so a cancelled drag leaves no trace. */
  React.useEffect(() => {
    if (open && data) setRows(data.items);
    if (!open) setRows(null);
  }, [open, data]);

  const save = useMutation({
    mutationFn: (ids: string[]) => apiPatch('/api/trips', { ids }),
    onSuccess: () => {
      toast.success('Order saved');
      void client.invalidateQueries({ queryKey: ['trips'] });
      setOpen(false);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const changed =
    rows !== null && data !== undefined && rows.some((row, index) => row.id !== data.items[index]?.id);

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <ArrowUpDown className="mr-1.5 size-4" />
        Change order
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Order of the journeys</DialogTitle>
            <DialogDescription>
              Drag a journey up or down — or focus its handle and use the arrow keys. This is the order
              on the homepage, on All trips and wherever else the site lists journeys. Drafts keep their
              place for the day they are published.
            </DialogDescription>
          </DialogHeader>

          {isLoading || !rows ? (
            <div className="flex justify-center py-10 text-muted-foreground">
              <Loader2 className="size-5 animate-spin" />
            </div>
          ) : (
            <SortableList
              items={rows}
              itemKey={(row) => row.id}
              onChange={setRows}
              describeItem={(row, index) => `${index + 1}. ${row.title}`}
              renderItem={(row, index) => (
                <div className="flex min-w-0 items-center gap-3">
                  <span className="w-6 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm">{row.title}</span>
                  <span className="hidden text-xs text-muted-foreground sm:inline">
                    {row.durationDays} days
                  </span>
                  <StatusBadge status={row.status} />
                </div>
              )}
            />
          )}

          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!changed || save.isPending}
              onClick={() => rows && save.mutate(rows.map((row) => row.id))}
            >
              {save.isPending && <Loader2 className="mr-1.5 size-4 animate-spin" />}
              Save order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
