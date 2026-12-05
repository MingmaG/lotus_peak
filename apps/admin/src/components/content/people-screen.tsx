'use client';

import * as React from 'react';
import { ImagePlus } from 'lucide-react';

import { CatalogueScreen } from './catalogue';
import { SeoPanel, type SeoValue } from './seo-panel';
import { StatusSelect } from './icon-select';
import { MediaMultiPicker, MediaPicker, type PickedMedia } from '@/components/media/media-picker';
import { Field, Section } from '@/components/shared/editor-shell';
import { SortableList, StringList } from '@/components/shared/sortable-list';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { RichTextEditor } from '@/components/editor/rich-text-editor';
import { personPath } from '@/server/services/content-paths';

type Group = 'FOUNDER' | 'LEADERSHIP' | 'GUIDE' | 'TEAM';
type Kind = 'LICENCE' | 'CERTIFICATE' | 'AWARD';

/** The About page's order, which is also the order of this list. */
const GROUPS: { value: Group; label: string }[] = [
  { value: 'FOUNDER', label: 'Founder' },
  { value: 'LEADERSHIP', label: 'Leadership' },
  { value: 'GUIDE', label: 'Guide' },
  { value: 'TEAM', label: 'The office' },
];

const KINDS: { value: Kind; label: string }[] = [
  { value: 'LICENCE', label: 'Licence' },
  { value: 'CERTIFICATE', label: 'Certificate' },
  { value: 'AWARD', label: 'Award' },
];

interface CredentialRow {
  id?: string;
  kind: Kind;
  title: string;
  issuer: string | null;
  year: number | null;
  note: string | null;
  image: PickedMedia | null;
}

interface Row {
  id: string;
  slug: string;
  name: string;
  role: string;
  group: Group;
  summary: string | null;
  bio: string;
  photo: PickedMedia | null;
  hometown: string | null;
  since: number | null;
  languages: string[];
  specialities: string[];
  showOnAbout: boolean;
  gallery: PickedMedia[];
  credentials: CredentialRow[];
  status: 'DRAFT' | 'SCHEDULED' | 'PUBLISHED' | 'ARCHIVED';
  ogImage: PickedMedia | null;
  [key: string]: unknown;
}

/** A credential being edited. `key` keeps a row's identity while it is dragged. */
interface CredentialForm {
  key: string;
  kind: Kind;
  title: string;
  issuer: string;
  year: string;
  note: string;
  image: PickedMedia | null;
}

interface Form {
  slug: string;
  name: string;
  role: string;
  group: Group;
  summary: string;
  bio: string;
  photo: PickedMedia | null;
  hometown: string;
  since: string;
  languages: string;
  specialities: string[];
  showOnAbout: boolean;
  gallery: PickedMedia[];
  credentials: CredentialForm[];
  status: string;
  seo: SeoValue;
  ogImage: PickedMedia | null;
  isNew: boolean;
}

/** A new person's SEO tab: nothing overridden, so every field falls back. */
const EMPTY_SEO: SeoValue = {
  metaTitle: null,
  metaDescription: null,
  canonicalUrl: null,
  noIndex: false,
  noFollow: false,
  ogTitle: null,
  ogDescription: null,
  ogImageId: null,
  twitterCard: 'summary_large_image',
  keywords: [],
  focusKeyword: null,
  schemaJson: null,
  sitemapPriority: 0.5,
  sitemapChangeFreq: 'monthly',
};

/** The SEO columns of a row, which `GET /api/people` returns as they are. */
function seoOf(row: Row): SeoValue {
  const value = (key: keyof SeoValue) => (row[key] ?? EMPTY_SEO[key]) as never;
  return {
    metaTitle: value('metaTitle'),
    metaDescription: value('metaDescription'),
    canonicalUrl: value('canonicalUrl'),
    noIndex: value('noIndex'),
    noFollow: value('noFollow'),
    ogTitle: value('ogTitle'),
    ogDescription: value('ogDescription'),
    ogImageId: value('ogImageId'),
    twitterCard: row.twitterCard === 'summary' ? 'summary' : 'summary_large_image',
    keywords: value('keywords'),
    focusKeyword: value('focusKeyword'),
    schemaJson: value('schemaJson'),
    sitemapPriority: value('sitemapPriority'),
    sitemapChangeFreq: value('sitemapChangeFreq'),
  };
}

const groupLabel = (group: Group) => GROUPS.find((entry) => entry.value === group)?.label ?? group;

/** A year typed into a text box, or null. Anything that is not four digits is null. */
const toYear = (value: string): number | null => (/^\d{4}$/.test(value.trim()) ? Number(value) : null);

export function PeopleScreen({
  canWrite,
  canDelete,
  editId,
  siteUrl = '',
}: {
  canWrite: boolean;
  canDelete: boolean;
  /** The public site's origin, for the SEO tab's address and preview. */
  siteUrl?: string;
  /** Undefined draws the list; a string or null draws the editor. */
  editId?: string | null;
}) {
  return (
    <CatalogueScreen<Row, Form>
      endpoint="/api/people"
      queryKey="people"
      basePath="/people"
      title="People"
      description="The founder, the guides and the office. The About page introduces them in that order, and within each group in the order of this list."
      editId={editId}
      primary={(row) => row.name}
      secondary={(row) =>
        [groupLabel(row.group), row.role, row.showOnAbout ? null : 'not on the About page']
          .filter(Boolean)
          .join(' · ')
      }
      thumbnail={(row) => row.photo?.url ?? null}
      addLabel="Add somebody"
      emptyTitle="Nobody here yet"
      emptyDescription="The founder, the guides, and whoever else the About page should introduce."
      editTitle={(form) => (form.isNew ? 'Somebody new' : form.name)}
      canWrite={canWrite}
      canDelete={canDelete}
      blank={() => ({
        slug: '',
        name: '',
        role: '',
        group: 'GUIDE',
        summary: '',
        bio: '',
        photo: null,
        hometown: '',
        since: '',
        languages: '',
        specialities: [],
        showOnAbout: true,
        gallery: [],
        credentials: [],
        status: 'PUBLISHED',
        seo: EMPTY_SEO,
        ogImage: null,
        isNew: true,
      })}
      toForm={(row) => ({
        slug: row.slug,
        name: row.name,
        role: row.role,
        group: row.group,
        summary: row.summary ?? '',
        bio: row.bio,
        photo: row.photo,
        hometown: row.hometown ?? '',
        since: row.since ? String(row.since) : '',
        languages: row.languages.join(', '),
        specialities: row.specialities,
        showOnAbout: row.showOnAbout,
        gallery: row.gallery,
        credentials: row.credentials.map((credential) => ({
          key: credential.id ?? crypto.randomUUID(),
          kind: credential.kind,
          title: credential.title,
          issuer: credential.issuer ?? '',
          year: credential.year ? String(credential.year) : '',
          note: credential.note ?? '',
          image: credential.image,
        })),
        status: row.status,
        seo: seoOf(row),
        ogImage: row.ogImage ?? null,
        isNew: false,
      })}
      toBody={(form) => ({
        slug: form.slug.trim() || undefined,
        name: form.name,
        role: form.role,
        group: form.group,
        summary: form.summary.trim() || null,
        bio: form.bio,
        photoId: form.photo?.id ?? null,
        hometown: form.hometown.trim() || null,
        since: toYear(form.since),
        languages: form.languages
          .split(',')
          .map((word) => word.trim())
          .filter(Boolean),
        specialities: form.specialities.map((line) => line.trim()).filter(Boolean),
        showOnAbout: form.showOnAbout,
        galleryIds: form.gallery.map((media) => media.id),
        /* A row with no title is a row somebody added and never filled in.
           Dropped rather than refused, the way an empty highlight is. */
        credentials: form.credentials
          .filter((credential) => credential.title.trim())
          .map((credential) => ({
            kind: credential.kind,
            title: credential.title.trim(),
            issuer: credential.issuer.trim() || null,
            year: toYear(credential.year),
            note: credential.note.trim() || null,
            imageId: credential.image?.id ?? null,
          })),
        status: form.status,
        seo: { ...form.seo, ogImageId: form.ogImage?.id ?? null },
      })}
      renderForm={(form, set) => (
        <>
          <Section title="Who they are">
            <Field label="Name">
              <Input value={form.name} onChange={(event) => set({ name: event.target.value })} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Place in the team" hint="Where the About page puts them.">
                <Select value={form.group} onValueChange={(group) => set({ group: group as Group })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {GROUPS.map((group) => (
                      <SelectItem key={group.value} value={group.value}>
                        {group.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="What they do" hint="“Founder and director”, “Senior guide”, “Lam”.">
                <Input value={form.role} onChange={(event) => set({ role: event.target.value })} />
              </Field>
            </div>
            <Field label="One sentence for the card" hint="Under their name on the About page. The bio is for their own page.">
              <Input
                value={form.summary}
                maxLength={240}
                onChange={(event) => set({ summary: event.target.value })}
              />
            </Field>
            <Field label="About them">
              <RichTextEditor
                value={form.bio}
                onChange={(bio) => set({ bio })}
                compact
                minHeight="min-h-[200px]"
                placeholder="Who they are, how they came to this work, and what they do on a journey."
              />
            </Field>
            <MediaPicker
              label="Portrait"
              description="A portrait. The design puts these on white rather than on a tint — a wash behind a face reads badly."
              value={form.photo}
              onChange={(photo) => set({ photo })}
            />
          </Section>

          <Section title="Details" description="Each prints on their page only when it is filled in.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="From, or based in">
                <Input
                  value={form.hometown}
                  placeholder="Bumthang"
                  onChange={(event) => set({ hometown: event.target.value })}
                />
              </Field>
              <Field label="Guiding since" hint="A year. For the office, the year they joined.">
                <Input
                  value={form.since}
                  inputMode="numeric"
                  placeholder="2009"
                  onChange={(event) => set({ since: event.target.value })}
                />
              </Field>
            </div>
            <Field label="Languages" hint="Comma-separated.">
              <Input
                value={form.languages}
                placeholder="Dzongkha, English, Hindi"
                onChange={(event) => set({ languages: event.target.value })}
              />
            </Field>
            <Field label="What to ask them for" hint="One per line. “Meditation retreats”, “High-altitude treks”.">
              <StringList
                items={form.specialities}
                onChange={(specialities) => set({ specialities })}
                addLabel="Add a speciality"
              />
            </Field>
          </Section>

          <PersonGalleryEditor items={form.gallery} onChange={(gallery) => set({ gallery })} />

          <CredentialsEditor
            items={form.credentials}
            onChange={(credentials) => set({ credentials })}
          />

          <Section title="On the website">
            <label className="flex items-start justify-between gap-4">
              <span>
                <span className="block text-sm font-medium">On the About page, with a page of their own</span>
                <span className="mt-1 block text-xs text-muted-foreground">
                  Off keeps them as a departure’s guide and in any page that names them, but out of the team.
                </span>
              </span>
              <Switch checked={form.showOnAbout} onCheckedChange={(showOnAbout) => set({ showOnAbout })} />
            </label>
            <Field
              label="Address"
              hint={
                form.slug || !form.isNew
                  ? `${personPath(form.slug || '…')}. Changing it keeps the old address working.`
                  : 'Made from their name when left empty.'
              }
            >
              <Input value={form.slug} onChange={(event) => set({ slug: event.target.value })} />
            </Field>
            <Field label="Status">
              <StatusSelect value={form.status} onChange={(status) => set({ status })} />
            </Field>
          </Section>

          {/* Their own page's search and sharing, like every other page's. */}
          <SeoPanel
            kind="person"
            value={form.seo}
            onChange={(patch) => set({ seo: { ...form.seo, ...patch } })}
            inherited={{
              title: [form.name, form.role].filter(Boolean).join(', '),
              description: form.summary || form.role,
            }}
            ogImage={form.ogImage}
            onOgImage={(ogImage) => set({ ogImage })}
            url={`${siteUrl}${personPath(form.slug || '…')}`}
          />
        </>
      )}
    />
  );
}

/** Photographs for their page: out on a trail, at a festival, with a group. */
function PersonGalleryEditor({
  items,
  onChange,
}: {
  items: PickedMedia[];
  onChange: (items: PickedMedia[]) => void;
}) {
  return (
    <Section
      title="Gallery"
      description="Photographs for their page. With none, the page has no gallery and no heading for one."
    >
      <SortableList
        items={items}
        itemKey={(item) => item.id}
        onChange={onChange}
        onRemove={(index) => onChange(items.filter((_, i) => i !== index))}
        empty="No photographs yet."
        describeItem={(item, index) => item.alt || `photograph ${index + 1}`}
        renderItem={(item) => (
          <div className="flex items-center gap-3">
            <img src={item.thumbnailUrl ?? item.url} alt="" className="size-14 shrink-0 rounded object-cover" />
            <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
              {item.alt || <span className="text-destructive">No description</span>}
            </p>
          </div>
        )}
      />
      <MediaMultiPicker
        onPick={(media) =>
          onChange([
            ...items,
            /* `(personId, mediaId)` is unique: a photograph already here is skipped. */
            ...media.filter((one) => !items.some((item) => item.id === one.id)),
          ])
        }
        trigger={
          <Button type="button" variant="outline" size="sm">
            <ImagePlus className="mr-1.5 size-3.5" />
            Add photographs
          </Button>
        }
      />
    </Section>
  );
}

/** Licences, certificates and awards. Each kind is its own heading on the page. */
function CredentialsEditor({
  items,
  onChange,
}: {
  items: CredentialForm[];
  onChange: (items: CredentialForm[]) => void;
}) {
  const patch = (index: number, value: Partial<CredentialForm>) => {
    onChange(items.map((item, i) => (i === index ? { ...item, ...value } : item)));
  };

  return (
    <Section
      title="Licences, certificates and awards"
      description="A guide’s licence, a first-aid certificate, an award. A kind with nothing in it prints no heading."
    >
      <SortableList
        items={items}
        itemKey={(item) => item.key}
        onChange={onChange}
        onRemove={(index) => onChange(items.filter((_, i) => i !== index))}
        onAdd={() =>
          onChange([
            ...items,
            {
              key: crypto.randomUUID(),
              kind: 'LICENCE',
              title: '',
              issuer: '',
              year: '',
              note: '',
              image: null,
            },
          ])
        }
        addLabel="Add a licence, certificate or award"
        empty="None yet."
        describeItem={(item, index) => item.title || `credential ${index + 1}`}
        renderItem={(item, index) => (
          <div className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-[9rem_1fr]">
              <Select value={item.kind} onValueChange={(kind) => patch(index, { kind: kind as Kind })}>
                <SelectTrigger aria-label="Kind">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {KINDS.map((kind) => (
                    <SelectItem key={kind.value} value={kind.value}>
                      {kind.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                aria-label="Title"
                value={item.title}
                placeholder="Licensed tour guide"
                onChange={(event) => patch(index, { title: event.target.value })}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-[1fr_6rem]">
              <Input
                aria-label="Issued by"
                value={item.issuer}
                placeholder="Issued by — Department of Tourism"
                onChange={(event) => patch(index, { issuer: event.target.value })}
              />
              <Input
                aria-label="Year"
                value={item.year}
                inputMode="numeric"
                placeholder="Year"
                onChange={(event) => patch(index, { year: event.target.value })}
              />
            </div>
            <Input
              aria-label="Detail"
              value={item.note}
              placeholder="A line of detail — a licence number, what the award was for"
              onChange={(event) => patch(index, { note: event.target.value })}
            />
            <MediaPicker
              label="Scan or photograph"
              description="Optional. The certificate itself, or the award."
              value={item.image}
              onChange={(image) => patch(index, { image })}
            />
          </div>
        )}
      />
    </Section>
  );
}
