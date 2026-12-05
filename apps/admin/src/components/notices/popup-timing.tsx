'use client';

import { Field } from '@/components/shared/editor-shell';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export type Frequency = 'ONCE' | 'SESSION' | 'DAILY' | 'ALWAYS';

/** In the office's words. The hint is what a visitor actually experiences. */
export const FREQUENCIES: { value: Frequency; label: string; hint: string }[] = [
  { value: 'ONCE', label: 'Once', hint: 'Each visitor sees it once. Editing it shows it once more.' },
  { value: 'SESSION', label: 'Once a visit', hint: 'Again each time they come back to the site.' },
  { value: 'DAILY', label: 'Once a day', hint: 'At most once a day for each visitor.' },
  { value: 'ALWAYS', label: 'Every time', hint: 'On every page they open. Use sparingly.' },
];

/** How often a notice comes back. Used by pop-ups and by announcements. */
export function FrequencyField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Frequency;
  onChange: (value: Frequency) => void;
}) {
  return (
    <Field label={label} hint={FREQUENCIES.find((option) => option.value === value)?.hint}>
      <Select value={value} onValueChange={(next) => onChange(next as Frequency)}>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {FREQUENCIES.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

/**
 * How soon a pop-up opens and how often it comes back.
 *
 * The delay counts from when the page began to load, not from when its
 * scripts finished — on the home page, with the film and the large
 * photographs, those are seconds apart, and the old fixed six seconds started
 * from the later one.
 */
export function PopupTimingFields({
  frequency,
  delaySeconds,
  onChange,
  disabled,
}: {
  frequency: Frequency;
  delaySeconds: number;
  onChange: (value: { frequency?: Frequency; delaySeconds?: number }) => void;
  disabled?: boolean;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field
        label="Opens after"
        hint={
          delaySeconds === 0
            ? 'As soon as the page can show it — or as soon as the pop-up before it closes.'
            : `${delaySeconds} second${delaySeconds === 1 ? '' : 's'} after the page starts to load, or after the pop-up before it closes.`
        }
      >
        <div className="flex items-center gap-2">
          <Input
            type="number"
            min={0}
            max={60}
            step={1}
            disabled={disabled}
            className="w-24"
            value={delaySeconds}
            onChange={(event) =>
              onChange({ delaySeconds: Math.max(0, Math.min(60, Math.round(Number(event.target.value) || 0))) })
            }
          />
          <span className="text-sm text-muted-foreground">seconds</span>
        </div>
      </Field>
      <FrequencyField label="How often" value={frequency} onChange={(next) => onChange({ frequency: next })} />
    </div>
  );
}
