'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RotateCcw } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';

import { Field } from '@/components/shared/editor-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { apiGet, apiPut } from '@/lib/api-client';

interface Strip {
  enabled: boolean;
  source: 'POPUP' | 'ALL';
  label: string;
  linkLabel: string;
  background: string | null;
  text: string | null;
  accent: string | null;
}

type ColourKey = 'background' | 'text' | 'accent';

/**
 * The website's own colours for the strip, for the preview and for the
 * swatches while nothing is chosen. They mirror `--sky-ink`, `--paper` and
 * `--saffron` in the website's tokens; null is what is saved, so a change to
 * the design reaches a strip nobody recoloured.
 */
const DESIGN: Record<ColourKey, string> = {
  background: '#0c3e5c',
  text: '#ffffff',
  accent: '#d98a2b',
};

const COLOURS: { key: ColourKey; label: string; hint: string }[] = [
  { key: 'background', label: 'Background', hint: 'The strip itself.' },
  { key: 'text', label: 'Text', hint: 'The journey, its dates and price.' },
  { key: 'accent', label: 'Accent', hint: 'The label and the link.' },
];

/**
 * The upcoming-trips strip: one thin line above every page of the website,
 * taking turns through the coming departures and linking to Upcoming trips.
 *
 * Beside the pop-up's card because it draws on the same departures and is
 * switched the same way; the colours are here, not in the design tokens,
 * because the office wanted to be able to make it stand out for a season.
 */
export function DeparturesStripCard({ canWrite }: { canWrite: boolean }) {
  const client = useQueryClient();
  const { data } = useQuery<{ item: Strip }>({
    queryKey: ['departures-strip'],
    queryFn: () => apiGet('/api/departures/strip'),
  });
  const [form, setForm] = React.useState<Strip | null>(null);
  React.useEffect(() => {
    if (data && form === null) setForm(data.item);
  }, [data, form]);

  const save = useMutation({
    mutationFn: () => apiPut<{ item: Strip }>('/api/departures/strip', form),
    onSuccess: (result: { item: Strip }) => {
      client.setQueryData(['departures-strip'], result);
      setForm(result.item);
      toast.success('Saved');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (!form) return null;
  const set = (patch: Partial<Strip>) => setForm((current) => (current ? { ...current, ...patch } : current));
  const changed = data !== undefined && JSON.stringify(data.item) !== JSON.stringify(form);
  const colour = (key: ColourKey) => form[key] ?? DESIGN[key];

  return (
    <section className="rounded-lg border bg-card p-4 sm:p-5">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-medium">The upcoming trips strip</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            One thin line above every page of the website. It takes turns through the coming departures, one at a
            time, and links to the Upcoming trips page. With no departures ahead it does not appear.
          </p>
        </div>
        <Switch
          checked={form.enabled}
          disabled={!canWrite}
          aria-label="Show the upcoming trips strip"
          onCheckedChange={(enabled) => set({ enabled })}
        />
      </div>

      {/* What it will look like: the one line, at the size a visitor sees it. */}
      <div
        aria-hidden="true"
        className="mb-5 flex h-8 items-center gap-3 overflow-hidden whitespace-nowrap rounded-md px-3 text-xs"
        style={{ background: colour('background'), color: colour('text'), opacity: form.enabled ? 1 : 0.45 }}
      >
        <span
          className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
          style={{ background: colour('accent'), color: colour('background') }}
        >
          {form.label || 'Upcoming trips'}
        </span>
        <span className="min-w-0 truncate">
          <strong className="font-medium">Jomolhari trek</strong> · 4–15 Oct 2027 · from US$ 4,500
        </span>
        <span className="ml-auto shrink-0 font-medium" style={{ color: colour('accent') }}>
          {form.linkLabel || 'All dates'} →
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Which departures">
          <Select
            value={form.source}
            disabled={!canWrite}
            onValueChange={(source) => set({ source: source as Strip['source'] })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Every upcoming departure</SelectItem>
              <SelectItem value="POPUP">Only those shown in the pop-up</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field label="Label" hint="The tag at the start. “Upcoming trips”, “Join a group”.">
          <Input
            value={form.label}
            maxLength={24}
            disabled={!canWrite}
            onChange={(event) => set({ label: event.target.value })}
          />
        </Field>
        <Field label="Link" hint="At the end, to the Upcoming trips page.">
          <Input
            value={form.linkLabel}
            maxLength={24}
            disabled={!canWrite}
            onChange={(event) => set({ linkLabel: event.target.value })}
          />
        </Field>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        {COLOURS.map(({ key, label, hint }) => (
          <Field key={key} label={label} hint={form[key] ? hint : `${hint} The website’s own colour.`}>
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label={`${label} colour`}
                value={colour(key)}
                disabled={!canWrite}
                onChange={(event) => set({ [key]: event.target.value } as Partial<Strip>)}
                className="h-9 w-12 cursor-pointer rounded border bg-transparent p-1 disabled:cursor-not-allowed"
              />
              <Input value={colour(key)} readOnly className="font-mono text-xs" aria-label={`${label} colour code`} />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                title="Back to the website’s own colour"
                aria-label={`Reset ${label.toLowerCase()} colour`}
                disabled={!canWrite || form[key] === null}
                onClick={() => set({ [key]: null } as Partial<Strip>)}
              >
                <RotateCcw className="h-4 w-4" />
              </Button>
            </div>
          </Field>
        ))}
      </div>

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
