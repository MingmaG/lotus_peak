'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as React from 'react';
import { toast } from 'sonner';

import { Field } from '@/components/shared/editor-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { apiGet, apiPut } from '@/lib/api-client';

interface Motion {
  revealSeconds: number;
  staggerPercent: number;
  glideSeconds: number;
}

/** The website's own pace, as the design was drawn: slow, on purpose. */
const DESIGN: Motion = { revealSeconds: 1.8, staggerPercent: 100, glideSeconds: 2.4 };
/** What this site starts with: brisk enough that nobody waits on the words. */
const BRISK: Motion = { revealSeconds: 0.9, staggerPercent: 50, glideSeconds: 1.6 };

function NumberField({
  label,
  hint,
  unit,
  value,
  min,
  max,
  step,
  disabled,
  onChange,
}: {
  label: string;
  hint: React.ReactNode;
  unit: string;
  value: number;
  min: number;
  max: number;
  step: number;
  disabled: boolean;
  onChange: (value: number) => void;
}) {
  const id = React.useId();
  return (
    <Field label={label} hint={hint} htmlFor={id}>
      <div className="flex items-center gap-2">
        <Input
          id={id}
          type="number"
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          className="w-24"
          value={value}
          onChange={(event) => {
            const n = Number(event.target.value);
            if (Number.isFinite(n)) onChange(Math.max(min, Math.min(max, n)));
          }}
        />
        <span className="text-sm text-muted-foreground">{unit}</span>
      </div>
    </Field>
  );
}

/**
 * How quickly the website moves.
 *
 * Three numbers, each saying in the hint what a visitor will see, and two
 * buttons for the two paces worth knowing: the design's own, and the brisker
 * one the site starts on. A visitor whose device asks for reduced motion sees
 * no movement at all, whatever is set here.
 */
export function MotionForm({ canWrite }: { canWrite: boolean }) {
  const client = useQueryClient();
  const { data } = useQuery<{ item: Motion }>({
    queryKey: ['website-motion'],
    queryFn: () => apiGet('/api/settings/motion'),
  });
  const [form, setForm] = React.useState<Motion | null>(null);
  React.useEffect(() => {
    if (data && form === null) setForm(data.item);
  }, [data, form]);

  const save = useMutation({
    mutationFn: () => apiPut('/api/settings/motion', form),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['website-motion'] });
      toast.success('Saved. The website picks it up within a few seconds.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (!form) return null;
  const set = (next: Partial<Motion>) => setForm((current) => (current ? { ...current, ...next } : current));
  const changed =
    data &&
    (data.item.revealSeconds !== form.revealSeconds ||
      data.item.staggerPercent !== form.staggerPercent ||
      data.item.glideSeconds !== form.glideSeconds);

  return (
    <section className="max-w-2xl rounded-lg border bg-card p-4 sm:p-5">
      <div className="grid gap-5">
        <NumberField
          label="Words and photographs appear over"
          unit="seconds"
          value={form.revealSeconds}
          min={0.2}
          max={4}
          step={0.1}
          disabled={!canWrite}
          onChange={(revealSeconds) => set({ revealSeconds })}
          hint="How long each paragraph, heading and photograph takes to fade in as the visitor scrolls to it. Lower is quicker. The design's own is 1.8."
        />
        <NumberField
          label="Space between items of a group"
          unit="% of the design's"
          value={form.staggerPercent}
          min={0}
          max={100}
          step={5}
          disabled={!canWrite}
          onChange={(staggerPercent) => set({ staggerPercent: Math.round(staggerPercent) })}
          hint="Cards in a row, or a heading and its paragraph, appear one after another. 100 keeps the design's spacing; 0 brings them in together."
        />
        <NumberField
          label="Glide to a journey's dates or enquiry form over"
          unit="seconds"
          value={form.glideSeconds}
          min={0.5}
          max={5}
          step={0.1}
          disabled={!canWrite}
          onChange={(glideSeconds) => set({ glideSeconds })}
          hint="From a Register button or a departure card, the journey's page opens at the top and scrolls down to the section over this long."
        />
      </div>
      {canWrite && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setForm(BRISK)}>
              Brisk
            </Button>
            <Button size="sm" variant="outline" onClick={() => setForm(DESIGN)}>
              As designed (slower)
            </Button>
          </div>
          <Button size="sm" disabled={!changed || save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? 'Saving' : 'Save'}
          </Button>
        </div>
      )}
    </section>
  );
}
