'use client';

import { AlertTriangle, Check, Circle, X } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { TripFormData } from './trip-editor';

/**
 * Everything a journey page is made of, and which of it the page cannot do
 * without.
 *
 * Three levels, because they are three different instructions:
 *
 * - **Required** — publishing is refused without it. This list mirrors
 *   `problemsPublishingTrip` on the server, which remains the authority; the
 *   checklist only says the same thing earlier, while there is still time to
 *   write it, rather than at the moment of pressing Publish.
 * - **Recommended** — the page publishes without it, but reads thinner, ranks
 *   worse or answers fewer of the questions an enquiry asks.
 * - **Optional** — a band or a link that simply does not appear when empty.
 *
 * It reads the form as it stands on screen, unsaved edits included, so it
 * ticks as the office types.
 */

export type ChecklistLevel = 'required' | 'recommended' | 'optional';

export interface ChecklistItem {
  key: string;
  level: ChecklistLevel;
  label: string;
  /** What it is for, in a sentence. */
  why: string;
  done: boolean;
  /** What is there now — "11 days", "4 photographs". */
  summary?: string;
  tab: string;
}

/** Text from a rich-text document, for "is there anything in it". */
function plain(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function tripChecklist(form: TripFormData): { section: string; items: ChecklistItem[] }[] {
  const overview = plain(form.overview);
  const metaTitle = form.seo.metaTitle?.trim() ?? '';
  const metaDescription = form.seo.metaDescription?.trim() ?? '';
  const descriptionUsed = metaDescription || form.excerpt.trim();

  return [
    {
      section: 'The journey',
      items: [
        {
          key: 'title',
          level: 'required',
          label: 'Name',
          why: 'The page heading, the card title and the search-result title.',
          done: form.title.trim().length > 0,
          summary: form.title.trim() || undefined,
          tab: 'journey',
        },
        {
          key: 'slug',
          level: 'required',
          label: 'Web address',
          why: 'Where the page lives on the site.',
          done: form.slug.trim().length > 0,
          summary: form.slug ? `/trips/${form.slug}` : undefined,
          tab: 'journey',
        },
        {
          key: 'excerpt',
          level: 'recommended',
          label: 'Excerpt — the short description',
          why: 'The sentence on every card for this journey, and the search description when none is written under SEO.',
          done: form.excerpt.trim().length > 0,
          summary: form.excerpt.trim() ? count(form.excerpt.trim().length, 'character') : undefined,
          tab: 'journey',
        },
        {
          key: 'overview',
          level: 'required',
          label: 'Overview',
          why: 'The opening paragraphs, first thing under the photograph.',
          done: overview.length > 0,
          summary: overview ? count(overview.split(' ').length, 'word') : undefined,
          tab: 'journey',
        },
        {
          key: 'regions',
          level: 'required',
          label: 'Region line',
          why: 'The places it goes through, read on the card under the title.',
          done: form.regions.length > 0,
          summary: form.regions.join(' · ') || undefined,
          tab: 'journey',
        },
        {
          key: 'facts',
          level: 'recommended',
          label: 'Days, nights, difficulty and highest point',
          why: 'The figures under the title. A journey of 0 days reads as a mistake.',
          done: form.durationDays > 0,
          summary: form.durationDays > 0 ? `${form.durationDays} days, ${form.nights} nights` : undefined,
          tab: 'journey',
        },
        {
          key: 'season',
          level: 'recommended',
          label: 'Best season',
          why: 'When to go — one of the first things a traveller decides by.',
          done: form.seasonLabel.trim().length > 0 || form.seasonKeys.length > 0,
          summary: form.seasonLabel.trim() || undefined,
          tab: 'journey',
        },
        {
          key: 'group',
          level: 'optional',
          label: 'Group size',
          why: 'Smallest and largest party, shown with the facts.',
          done: form.groupSizeMin !== null || form.groupSizeMax !== null,
          summary:
            form.groupSizeMin !== null || form.groupSizeMax !== null
              ? `${form.groupSizeMin ?? '?'}–${form.groupSizeMax ?? '?'} people`
              : undefined,
          tab: 'journey',
        },
        {
          key: 'destinations',
          level: 'recommended',
          label: 'Destinations it goes to',
          why: 'Lists this journey on those destinations’ pages.',
          done: form.destinationIds.length > 0,
          summary: form.destinationIds.length ? count(form.destinationIds.length, 'destination') : undefined,
          tab: 'links',
        },
      ],
    },
    {
      section: 'Photographs',
      items: [
        {
          key: 'hero',
          level: 'required',
          label: 'Cover photograph, with a description',
          why: 'The top of the page and every card. The description is what a screen reader says instead.',
          /* A photograph marked decorative in the library needs no description;
             the server accepts it the same way. */
          done: form.hero !== null && (form.hero.alt.trim().length > 0 || form.hero.isDecorative),
          summary: form.hero
            ? form.hero.alt.trim() || form.hero.isDecorative
              ? 'Chosen'
              : 'Chosen — needs a description in the media library'
            : undefined,
          tab: 'journey',
        },
        {
          key: 'gallery',
          level: 'recommended',
          label: 'Gallery',
          why: 'Photographs further down the page. Three or more read as a place; one reads as a stock image.',
          done: form.gallery.length >= 3,
          summary: form.gallery.length ? count(form.gallery.length, 'photograph') : undefined,
          tab: 'photographs',
        },
        {
          key: 'overviewImages',
          level: 'optional',
          label: 'Photographs beside the overview',
          why: 'Without one, the cover photograph is used.',
          done: form.overviewImage !== null,
          tab: 'journey',
        },
        {
          key: 'routeMap',
          level: 'optional',
          label: 'Route map',
          why: 'Drawn beside the itinerary when there is one.',
          done: form.routeMap !== null,
          tab: 'photographs',
        },
        {
          key: 'video',
          level: 'optional',
          label: 'Film',
          why: 'A YouTube or Vimeo address, shown with the photographs.',
          done: form.videoUrl.trim().length > 0,
          tab: 'photographs',
        },
      ],
    },
    {
      section: 'The days and what is in them',
      items: [
        {
          key: 'itinerary',
          level: 'required',
          label: 'Itinerary, day by day',
          why: 'The part every enquiry asks about.',
          done: form.itinerary.length > 0,
          summary: form.itinerary.length ? count(form.itinerary.length, 'day') : undefined,
          tab: 'itinerary',
        },
        {
          key: 'highlights',
          level: 'recommended',
          label: 'Highlights',
          why: 'The short list of what makes this journey itself.',
          done: form.highlights.some((line) => line.trim()),
          summary: form.highlights.filter((l) => l.trim()).length
            ? count(form.highlights.filter((l) => l.trim()).length, 'line')
            : undefined,
          tab: 'details',
        },
        {
          key: 'included',
          level: 'required',
          label: 'What is included and what is not',
          why: 'Publishing needs at least one line of either. Both lists together answer “what am I paying for”.',
          done: form.included.some((l) => l.trim()) || form.excluded.some((l) => l.trim()),
          summary: `${form.included.filter((l) => l.trim()).length} included, ${form.excluded.filter((l) => l.trim()).length} not`,
          tab: 'details',
        },
        {
          key: 'trail',
          level: 'optional',
          label: '“On the trail” band',
          why: 'The photograph and words above the itinerary. No photograph, no band.',
          done: form.trail.image !== null,
          tab: 'journey',
        },
        {
          key: 'profile',
          level: 'optional',
          label: 'Walking profile and extra figures',
          why: 'The altitude chart and any figures beyond the fixed five.',
          done: form.elevationProfile.length > 0 || form.stats.length > 0,
          tab: 'details',
        },
      ],
    },
    {
      section: 'Price and questions',
      items: [
        {
          key: 'price',
          level: 'required',
          label: 'From price',
          why: 'On every card and at the top of the page.',
          done: form.priceFromUsd > 0,
          summary: form.priceFromUsd > 0 ? `${form.priceCurrency || 'USD'} ${form.priceFromUsd.toLocaleString('en-GB')}` : undefined,
          tab: 'pricing',
        },
        {
          key: 'tiers',
          level: 'optional',
          label: 'Prices by party size',
          why: 'A table of what two, four or six travellers pay each.',
          done: form.pricingTiers.some((tier) => tier.label.trim()),
          summary: form.pricingTiers.length ? count(form.pricingTiers.length, 'tier') : undefined,
          tab: 'pricing',
        },
        {
          key: 'faqs',
          level: 'recommended',
          label: 'Questions and answers',
          why: 'Answer here what would otherwise be asked by email — and search engines show them.',
          done: form.faqs.some((faq) => faq.question.trim() && faq.answer.trim()),
          summary: form.faqs.length ? count(form.faqs.length, 'question') : undefined,
          tab: 'questions',
        },
        {
          key: 'related',
          level: 'optional',
          label: 'Related journeys, culture and journal',
          why: 'What the page offers next. Left empty, the site picks related journeys itself.',
          done: form.relatedTripIds.length + form.cultureIds.length + form.postIds.length > 0,
          tab: 'links',
        },
      ],
    },
    {
      section: 'Search and sharing (SEO)',
      items: [
        {
          key: 'metaDescription',
          level: 'recommended',
          label: 'Search description',
          why: 'The two lines under the title in a search result. Falls back to the excerpt; 70–160 characters reads best.',
          done: descriptionUsed.length >= 70 && descriptionUsed.length <= 160,
          summary: metaDescription
            ? `${metaDescription.length} characters`
            : form.excerpt.trim()
              ? `Using the excerpt (${form.excerpt.trim().length} characters)`
              : undefined,
          tab: 'seo',
        },
        {
          key: 'metaTitle',
          level: 'optional',
          label: 'Search title',
          why: 'Falls back to the name. Up to about 60 characters before a search result cuts it.',
          done: metaTitle.length > 0 && metaTitle.length <= 60,
          summary: metaTitle ? `${metaTitle.length} characters` : 'Using the name',
          tab: 'seo',
        },
        {
          key: 'ogImage',
          level: 'optional',
          label: 'Sharing image',
          why: 'The picture when the page is shared. Falls back to the cover photograph.',
          done: form.ogImage !== null,
          summary: form.ogImage ? 'Chosen' : 'Using the cover photograph',
          tab: 'seo',
        },
        {
          key: 'focusKeyword',
          level: 'optional',
          label: 'Focus keyword',
          why: 'The phrase this page should be found by, for the SEO hints.',
          done: (form.seo.focusKeyword ?? '').trim().length > 0,
          tab: 'seo',
        },
        {
          key: 'indexed',
          level: 'recommended',
          label: 'Visible to search engines',
          why: '“Hide from search engines” is on — the page will not be found by search.',
          done: !form.seo.noIndex,
          summary: form.seo.noIndex ? 'Hidden' : 'Visible',
          tab: 'seo',
        },
      ],
    },
  ];
}

/** Required items not yet done — the number on the Checklist tab. */
export function missingRequired(form: TripFormData): number {
  return tripChecklist(form)
    .flatMap((group) => group.items)
    .filter((item) => item.level === 'required' && !item.done).length;
}

const LEVEL: Record<ChecklistLevel, { label: string; className: string }> = {
  required: { label: 'Required', className: 'border-destructive/40 text-destructive' },
  recommended: { label: 'Recommended', className: 'border-status-attention/50 text-status-attention' },
  optional: { label: 'Optional', className: 'text-muted-foreground' },
};

export function TripChecklist({
  form,
  tabLabels,
  onGo,
}: {
  form: TripFormData;
  tabLabels: Record<string, string>;
  onGo: (tab: string) => void;
}) {
  const groups = tripChecklist(form);
  const all = groups.flatMap((group) => group.items);
  const required = all.filter((item) => item.level === 'required');
  const requiredDone = required.filter((item) => item.done).length;
  const recommended = all.filter((item) => item.level === 'recommended');
  const recommendedDone = recommended.filter((item) => item.done).length;

  return (
    <div className="space-y-6">
      <div className="rounded-lg border p-4">
        <p className="text-sm font-medium">
          {requiredDone === required.length
            ? 'Everything required is in place — this journey can be published.'
            : `${required.length - requiredDone} required ${required.length - requiredDone === 1 ? 'item is' : 'items are'} missing. Publishing is refused until ${required.length - requiredDone === 1 ? 'it is' : 'they are'} done.`}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Required {requiredDone}/{required.length} · Recommended {recommendedDone}/{recommended.length}.
          Ticks follow what is on screen, including edits not yet saved.
        </p>
      </div>

      {groups.map((group) => (
        <section key={group.section}>
          <h2 className="mb-2 text-sm font-semibold">{group.section}</h2>
          <ul className="divide-y rounded-lg border">
            {group.items.map((item) => (
              <li key={item.key} className="flex items-start gap-3 px-4 py-3">
                <StatusIcon item={item} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium">{item.label}</span>
                    <Badge variant="outline" className={cn('text-[10px]', LEVEL[item.level].className)}>
                      {LEVEL[item.level].label}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">{item.why}</p>
                  {item.summary && <p className="mt-1 truncate text-xs">{item.summary}</p>}
                </div>
                <Button variant="ghost" size="sm" className="shrink-0" onClick={() => onGo(item.tab)}>
                  {tabLabels[item.tab] ?? item.tab} →
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function StatusIcon({ item }: { item: ChecklistItem }) {
  if (item.done) {
    return <Check className="mt-0.5 size-4 shrink-0 text-status-published" aria-label="Done" />;
  }
  if (item.level === 'required') {
    return <X className="mt-0.5 size-4 shrink-0 text-destructive" aria-label="Missing" />;
  }
  if (item.level === 'recommended') {
    return <AlertTriangle className="mt-0.5 size-4 shrink-0 text-status-attention" aria-label="Worth adding" />;
  }
  return <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground/50" aria-label="Not used" />;
}
