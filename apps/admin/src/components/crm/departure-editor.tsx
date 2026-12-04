'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';

import { MediaPicker } from '@/components/media/media-picker';
import { Field } from '@/components/shared/editor-shell';
import { EditorPage } from '@/components/shared/editor-page';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { apiDelete, apiPatch, apiPost } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import { endFor, type DepartureForm } from './departure-form';
import { DepartureRegistrations } from './departure-registrations';

/** Radix's Select has no empty value, so "nobody yet" needs a word of its own. */
const NO_GUIDE = 'none';
const SUMMARY_MAX = 280;

/**
 * One departure, on a page of its own.
 *
 * Published departures are listed on their journey's page, each with a
 * Register button; the ones switched into the pop-up are also offered to
 * visitors as they arrive. Below the form, once it exists, is who has
 * registered.
 */
export function DepartureEditor({
  initial,
  trips,
  guides,
  canWrite,
  canDelete,
  canSeeRegistrations,
}: {
  initial: DepartureForm;
  trips: { id: string; title: string; durationDays: number; priceFromUsd: number }[];
  guides: { id: string; name: string; role: string; published: boolean }[];
  canWrite: boolean;
  canDelete: boolean;
  canSeeRegistrations: boolean;
}) {
  const router = useRouter();
  const client = useQueryClient();
  const [form, setForm] = React.useState(initial);
  const patch = (next: Partial<DepartureForm>) => setForm((current) => ({ ...current, ...next }));
  const tripOf = (id: string) => trips.find((trip) => trip.id === id);
  const current = tripOf(form.tripId);

  /**
   * The end date follows the start while it is still the journey's length
   * after it. Once the office has typed an end of their own — a departure
   * with a rest day added — moving the start leaves it alone.
   */
  const changeStart = (startDate: string) =>
    setForm((state) => {
      const days = tripOf(state.tripId)?.durationDays;
      const following = days !== undefined && state.endDate === endFor(state.startDate, days);
      return { ...state, startDate, endDate: following ? endFor(startDate, days) : state.endDate };
    });

  /**
   * Choosing another journey for a new departure brings its length and price,
   * unless the office already changed them from the last journey's.
   */
  const changeTrip = (tripId: string) =>
    setForm((state) => {
      const before = tripOf(state.tripId);
      const next = tripOf(tripId);
      if (!next) return { ...state, tripId };
      const endUntouched = !before || state.endDate === endFor(state.startDate, before.durationDays);
      const priceUntouched = !before || state.priceUsd === 0 || state.priceUsd === before.priceFromUsd;
      return {
        ...state,
        tripId,
        endDate: endUntouched ? endFor(state.startDate, next.durationDays) : state.endDate,
        priceUsd: priceUntouched ? next.priceFromUsd : state.priceUsd,
      };
    });

  const save = useMutation({
    mutationFn: () => {
      const body = {
        tripId: form.tripId,
        startDate: new Date(form.startDate).toISOString(),
        endDate: new Date(form.endDate).toISOString(),
        priceUsd: form.priceUsd,
        placesTotal: form.placesTotal ? Number(form.placesTotal) : null,
        placesLeft: form.placesLeft ? Number(form.placesLeft) : null,
        status: form.status,
        note: form.note || null,
        isFixed: form.isFixed,
        wasPriceUsd: form.wasPriceUsd ? Number(form.wasPriceUsd) : null,
        isPublished: form.isPublished,
        showInPopup: form.showInPopup,
        imageId: form.image?.id ?? null,
        summary: form.summary.trim() || null,
        guideId: form.guideId || null,
      };
      return form.id
        ? apiPatch(`/api/departures/${form.id}`, body)
        : apiPost('/api/departures', body);
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['departures'] });
      toast.success('Saved');
      router.push('/departures');
    },
    onError: (error: Error) => toast.error(error.message, { duration: 8_000 }),
  });

  const destroy = useMutation({
    mutationFn: () => apiDelete(`/api/departures/${form.id}`),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['departures'] });
      toast.success('Removed');
      router.push('/departures');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const journey = trips.find((trip) => trip.id === form.tripId)?.title;
  const title = form.id
    ? `${journey ?? 'Departure'}, ${formatDate(initial.startDate)}`
    : 'A new departure';

  return (
    <EditorPage
      title={title}
      description="Published departures are listed on the journey's page with a Register button. Registrations arrive as enquiries with this date on them."
      crumbs={[{ label: 'Departures', href: '/departures' }, { label: title }]}
      backHref="/departures"
      onSave={() => save.mutate()}
      isSaving={save.isPending}
      canSave={canWrite}
      {...(form.id && canDelete
        ? { onDelete: () => destroy.mutate(), deleteLabel: 'Remove this departure' }
        : {})}
    >
      <div className="rounded-lg border bg-card p-5 sm:p-6">
        <div className="space-y-5">
          {/* The API does not move a departure between journeys — PATCH has no
              tripId — so the choice is offered once, when it is made. A
              departure on the wrong journey is removed and added again. */}
          <Field
            label="Journey"
            hint={form.id ? 'Fixed once the departure exists. Remove it and add another to move it.' : undefined}
          >
            <Select
              value={form.tripId}
              disabled={form.id !== null}
              onValueChange={changeTrip}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {trips.map((trip) => (
                  <SelectItem key={trip.id} value={trip.id}>
                    {trip.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Starts">
              <Input
                type="date"
                value={form.startDate}
                onChange={(event) => changeStart(event.target.value)}
              />
            </Field>
            <Field
              label="Ends"
              hint={
                current
                  ? `The journey is ${current.durationDays} days, so it ends on ${formatDate(endFor(form.startDate, current.durationDays))}. Change it for a departure that differs.`
                  : undefined
              }
            >
              <Input
                type="date"
                value={form.endDate}
                onChange={(event) => patch({ endDate: event.target.value })}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Price, US$"
              hint={
                current
                  ? `Per person, for this departure. The journey is from US$ ${current.priceFromUsd.toLocaleString('en-GB')}.`
                  : 'Per person, for this departure.'
              }
            >
              <Input
                type="number"
                value={form.priceUsd}
                onChange={(event) => patch({ priceUsd: Number(event.target.value) })}
              />
            </Field>
            <Field
              label="Was"
              hint="Struck through beside the price, for an early-booking rate. Leave it empty and there is no strike-through."
            >
              <Input
                type="number"
                min={0}
                value={form.wasPriceUsd}
                onChange={(event) => patch({ wasPriceUsd: event.target.value })}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Places" hint="Leave empty not to publish a capacity.">
              <Input
                type="number"
                value={form.placesTotal}
                onChange={(event) => patch({ placesTotal: event.target.value })}
              />
            </Field>
            <Field label="Places left">
              <Input
                type="number"
                value={form.placesLeft}
                onChange={(event) => patch({ placesLeft: event.target.value })}
              />
            </Field>
          </div>

          <Field
            label="Status"
            hint="The site prints this as a word. It never prints “only 2 left” — the design has no urgency in it, and a count that reads as pressure is the same thing wearing a number."
          >
            <Select value={form.status} onValueChange={(status) => patch({ status })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="OPEN">Open</SelectItem>
                <SelectItem value="GUARANTEED">Guaranteed to run</SelectItem>
                <SelectItem value="FEW_PLACES">Few places</SelectItem>
                <SelectItem value="CLOSED">Closed</SelectItem>
                <SelectItem value="CANCELLED">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </Field>

          <Field label="Note">
            <Input
              value={form.note}
              placeholder="Timed to Paro Tshechu"
              onChange={(event) => patch({ note: event.target.value })}
            />
          </Field>

          <label className="flex items-center gap-2 text-sm">
            <Switch checked={form.isFixed} onCheckedChange={(isFixed) => patch({ isFixed })} />
            {/* Most of these journeys are sold as "we will find a date
                together". The fixed ones are the exception, and the site
                lists them as a calendar rather than as an invitation. */}
            A fixed date, running whoever books it
          </label>

          <label className="flex items-center gap-2 text-sm">
            <Switch
              checked={form.isPublished}
              onCheckedChange={(isPublished) => patch({ isPublished })}
            />
            Show it on the site
          </label>
        </div>
      </div>

      <div className="rounded-lg border bg-card p-5 sm:p-6">
        <div className="mb-5">
          <h2 className="text-sm font-medium">The card</h2>
          <p className="text-xs text-muted-foreground">
            How this date is drawn in the pop-up and in the journey page’s list. Anything left empty
            is taken from the journey.
          </p>
        </div>

        <div className="space-y-5">
          <Field
            label="Guide"
            hint={
              guides.find((guide) => guide.id === form.guideId)?.published === false
                ? 'Not yet published on the People screen, so the site names nobody until they are.'
                : 'From the People screen. Their photograph, name, role and languages are shown with the date.'
            }
          >
            <Select
              value={form.guideId || NO_GUIDE}
              onValueChange={(value) => patch({ guideId: value === NO_GUIDE ? '' : value })}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_GUIDE}>Nobody yet</SelectItem>
                {guides.map((guide) => (
                  <SelectItem key={guide.id} value={guide.id}>
                    {guide.name}
                    {guide.role ? ` · ${guide.role}` : ''}
                    {guide.published ? '' : ' (not published)'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <MediaPicker
            label="Photograph"
            description="Leave it empty for the journey's own photograph."
            value={form.image}
            onChange={(image) => patch({ image })}
          />

          <Field
            label="Summary"
            hint={`${form.summary.length} of ${SUMMARY_MAX} characters. Leave it empty for the journey's own line.`}
          >
            <Textarea
              rows={3}
              maxLength={SUMMARY_MAX}
              value={form.summary}
              placeholder="Eleven days timed to the Paro Tshechu, with two quiet days in Bumthang afterwards."
              onChange={(event) => patch({ summary: event.target.value })}
            />
          </Field>

          <label className="flex items-start gap-2 text-sm">
            <Switch
              checked={form.showInPopup}
              disabled={!form.isPublished}
              onCheckedChange={(showInPopup) => patch({ showInPopup })}
            />
            {/* Disabled while unpublished: the pop-up only ever offers what
                the journey page offers, and a hidden date in it would be a
                Register button for something the site does not list. */}
            <span>
              Offer it in the coming-departures pop-up
              <span className="block text-xs text-muted-foreground">
                Shown once to each visitor, a few seconds after they arrive. Up to six dates, soonest
                first; it stops offering this one the moment it starts.
              </span>
            </span>
          </label>
        </div>
      </div>

      {form.id && canSeeRegistrations && <DepartureRegistrations departureId={form.id} />}
    </EditorPage>
  );
}
