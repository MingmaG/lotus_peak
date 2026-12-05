/**
 * The wire format between the admin panel and the website.
 *
 * Types only — no runtime, no dependency, no database client. The admin panel
 * maps Prisma rows into these shapes in `src/server/services/public-site.ts`;
 * the website maps them into its own domain types in
 * `src/content/providers/api/`. Neither app can see the other's internals, and
 * a field that changes shape is a compile error in both at once rather than a
 * page that renders `undefined` in production.
 *
 * Two conventions run through all of it:
 *
 * - **Nothing is pre-formatted.** Prices are numbers, dates are ISO strings,
 *   altitudes are metres. The design has exact opinions about thin spaces and
 *   middots (`fmt` in the website's `content/types.ts`), and a payload that
 *   arrives as "US$ 4,500" is a payload that cannot be sorted or recalculated.
 * - **Ordering is explicit.** Every list arrives in the order the office chose.
 *   Arrays are ordered; the `order` column that produced them is not sent,
 *   because a consumer that re-sorts is a consumer that can disagree with the
 *   admin's own preview.
 */

/* -------------------------------------------------------------------------- */
/*  Envelope                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * Every public endpoint answers in this shape.
 *
 * The envelope exists so a payload can carry `generatedAt` without every
 * consumer having to special-case a bare array, and so an error is a typed
 * body rather than an HTML error page the website would try to `JSON.parse`.
 */
export interface ApiEnvelope<T> {
  data: T;
  /** When the admin panel built this payload. ISO 8601. */
  generatedAt: string;
}

export interface ApiError {
  error: { code: string; message: string; details?: unknown };
}

/* -------------------------------------------------------------------------- */
/*  Revalidation                                                               */
/* -------------------------------------------------------------------------- */

/**
 * Cache tags. The admin names the ones it touched when it publishes; the
 * website tags every fetch with them.
 *
 * `discovery` is its own tag rather than a member of the others because the
 * sitemap, robots.txt, llms.txt and the feed are invalidated by *everything*
 * and rendered by almost nothing. Folding it into `trips` would drop the one
 * cache entry that is expensive to rebuild on every single publish.
 */
export const REVALIDATE_TAGS = {
  trips: 'trips',
  destinations: 'destinations',
  activities: 'activities',
  seasons: 'seasons',
  culture: 'culture',
  journal: 'journal',
  gallery: 'gallery',
  reflections: 'reflections',
  people: 'people',
  pages: 'pages',
  navigation: 'navigation',
  site: 'site',
  redirects: 'redirects',
  discovery: 'discovery',
  emails: 'emails',
} as const;

export type RevalidateTag = (typeof REVALIDATE_TAGS)[keyof typeof REVALIDATE_TAGS];

export interface RevalidateRequest {
  tags: RevalidateTag[];
  /** Exact paths to drop as well, e.g. `/trips/valleys`. */
  paths?: string[];
  /** ISO timestamp, part of the signed payload. Rejected if badly skewed. */
  issuedAt: string;
}

/* -------------------------------------------------------------------------- */
/*  Media                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * An image, as the website receives it.
 *
 * `width` and `height` are required, not optional. `next/image` needs them to
 * reserve the box, and an image without them is a layout shift on every page
 * it appears on — so the admin refuses to publish a media row it could not
 * measure rather than sending a payload the website has to guess at.
 *
 * `alt` is required for the same reason it is required in the database: an
 * optional alt is an empty alt. Decorative images carry `alt: ''` explicitly
 * and `decorative: true`, which is a decision someone made rather than a
 * field someone skipped.
 */
export interface ApiImage {
  id: string;
  url: string;
  alt: string;
  width: number;
  height: number;
  /** Blurred placeholder, base64 data URI. Null when it could not be made. */
  blurDataUrl: string | null;
  /**
   * Focal point as fractions of the box, `[0.5, 0.5]` being the centre.
   *
   * The design crops hard — parallax bands, masked strips, 3/4 masonry cells —
   * and a face centred in the source is not a face centred in a 16/9 crop of
   * it. This becomes `object-position` on the site.
   */
  focal: [x: number, y: number];
  decorative: boolean;
  caption: string | null;
  credit: string | null;
}

/* -------------------------------------------------------------------------- */
/*  SEO                                                                        */
/* -------------------------------------------------------------------------- */

/** The SEO block every addressable entity carries. */
export interface ApiSeo {
  metaTitle: string | null;
  metaDescription: string | null;
  canonicalUrl: string | null;
  noIndex: boolean;
  noFollow: boolean;
  ogTitle: string | null;
  ogDescription: string | null;
  ogImage: ApiImage | null;
  twitterCard: 'summary' | 'summary_large_image';
  keywords: string[];
  /** Hand-written JSON-LD merged into the generated graph. Rarely used. */
  schemaJson: unknown | null;
  sitemapPriority: number;
  sitemapChangeFreq:
    | 'always'
    | 'hourly'
    | 'daily'
    | 'weekly'
    | 'monthly'
    | 'yearly'
    | 'never';
  /** ISO 8601, for `<lastmod>` and `dateModified`. */
  updatedAt: string;
}

/* -------------------------------------------------------------------------- */
/*  Site-wide: the company, in one place                                       */
/* -------------------------------------------------------------------------- */

export type SocialPlatform =
  | 'INSTAGRAM'
  | 'FACEBOOK'
  | 'YOUTUBE'
  | 'X'
  | 'TIKTOK'
  | 'LINKEDIN'
  | 'PINTEREST'
  | 'TRIPADVISOR'
  | 'WHATSAPP'
  | 'THREADS'
  | 'OTHER';

export interface ApiSocialLink {
  platform: SocialPlatform;
  /** Shown as the link text where a name is wanted. "Lotus Peak Bhutan". */
  label: string;
  /** `@lotuspeak`, without the URL. Null where the platform has no handle. */
  handle: string | null;
  url: string;
}

export type ContactChannelKind =
  | 'PHONE'
  | 'MOBILE'
  | 'WHATSAPP'
  | 'EMAIL'
  | 'FAX';

/**
 * One way to reach the company.
 *
 * `value` is the machine form — `+97517984485` for a phone, `info@lotuspeak.org`
 * for an email — and `display` is what a human reads: `+975 17984485`. Storing
 * both is not duplication: `tel:` needs the first and the footer needs the
 * second, and deriving either from the other means a formatter that has to know
 * Bhutanese numbering.
 */
export interface ApiContactChannel {
  kind: ContactChannelKind;
  label: string;
  value: string;
  display: string;
  isPrimary: boolean;
  /** WhatsApp only: the message the deep link pre-fills. */
  prefillMessage?: string | null;
}

export interface ApiAddress {
  /** What the footer prints, on its own line. "Norzin Lam, Thimphu". */
  line1: string;
  line2: string | null;
  /** `addressLocality` in the structured data. "Thimphu". */
  locality: string;
  /** `addressRegion`. The dzongkhag. */
  region: string | null;
  postalCode: string | null;
  country: string;
  countryCode: string;
  latitude: number | null;
  longitude: number | null;
  /** A Google Maps or Plus Code link, when the office keeps one. */
  mapUrl: string | null;
}

export interface ApiOfficeHours {
  /** 1 = Monday … 7 = Sunday, matching ISO-8601 and `dayOfWeek` in schema.org. */
  dayFrom: number;
  dayTo: number;
  /** `09:00`. Null on a closed row. */
  opens: string | null;
  closes: string | null;
  closed: boolean;
}

/**
 * What the office chose to play behind the home page's headline.
 *
 * Two values rather than three. The hero can also play an MP4 the website
 * serves itself, but nothing the office can reach puts a file under the
 * website's `public/assets`, so that route stays a developer's choice in
 * `apps/web/src/lib/hero-media.ts`. A third value here would be one the panel
 * could offer and never fulfil.
 */
export type HeroMediaChoice = 'image' | 'youtube';

export interface ApiCompany {
  legalName: string;
  /** What the site calls itself. "Lotus Peak". */
  name: string;
  tagline: string;
  /** The words over the home page's photograph. Empty: the tagline. */
  strapline: string;
  /**
   * What plays behind those words: the photograph, or a film on YouTube.
   *
   * It travels beside `strapline` because it is the same decision about the
   * same part of the same page, and the panel edits the two in one place.
   */
  heroMedia: HeroMediaChoice;
  /**
   * The film, as any address somebody might copy — a watch link, a `youtu.be`
   * share link, an embed address. Parsed by `@lotuspeak/video` on both sides.
   *
   * It stays filled when `heroMedia` is `image`, so a film can be put back
   * without being retyped, and the panel refuses `youtube` with nothing here.
   * The website still treats an address naming no film as the photograph: a
   * typo must cost the hero its motion, never its front door.
   */
  heroYoutubeUrl: string | null;
  description: string;
  foundedYear: number | null;
  /** Tourism Council of Bhutan licence, shown in the footer. */
  licenceNumber: string | null;
  registrationNumber: string | null;
  logo: ApiImage | null;
  /** Square, for the JSON-LD and the PWA icons. */
  markLogo: ApiImage | null;
  address: ApiAddress;
  contacts: ApiContactChannel[];
  socials: ApiSocialLink[];
  officeHours: ApiOfficeHours[];
}

export interface ApiNavLink {
  label: string;
  href: string;
  /** Opens in a new tab. */
  external: boolean;
  children: ApiNavLink[];
}

export interface ApiFooterColumn {
  title: string;
  links: ApiNavLink[];
}

/**
 * Everything the root layout needs, in one request.
 *
 * One object rather than five endpoints because the navigation, the footer, the
 * contact line and the default SEO are rendered on *every* page, and four
 * fetches per page render is four cache entries that can disagree about which
 * publish they came from.
 */
export interface ApiSite {
  company: ApiCompany;
  nav: ApiNavLink[];
  navCta: { label: string; href: string } | null;
  footer: {
    columns: ApiFooterColumn[];
    /** The short introduction under the company's name. Empty: the tagline. */
    note: string;
    /** `© {year} {name}` — the tokens are substituted by the website. */
    copyright: string;
    /** "Website by Trailma", the name linked. Null when the office named nobody. */
    credit: { label: string; name: string; url: string | null } | null;
    /** Which parts draw. Each is also left out when it has nothing in it. */
    show: { links: boolean; address: boolean; contacts: boolean; socials: boolean };
  };
  /**
   * The bands at the foot of every journey page: a heading each, and the words
   * on the link to that whole section. An empty `more` draws no link.
   */
  journeyBands: Record<'places' | 'culture' | 'journal' | 'related', { title: string; more: string }>;
  /** "Personally, within two days". Shown beside the enquiry form. */
  replyPromise: string;
  /** The monastery pledge the About and home pages state. */
  pledge: { percent: number; beneficiary: string; note: string | null } | null;
  /** Sustainable Development Fee, US$ per person per night. */
  sdfPerNightUsd: number;
  defaultSeo: {
    titleTemplate: string;
    defaultTitle: string;
    description: string;
    ogImage: ApiImage | null;
  };
  /** Absolute, no trailing slash. Canonicals and JSON-LD are built from it. */
  siteUrl: string;
  integrations: {
    googleAnalyticsId: string | null;
    googleTagManagerId: string | null;
    googleSiteVerification: string | null;
    metaPixelId: string | null;
    /** `+97517984485`, digits only — the wa.me path segment. */
    whatsappNumber: string | null;
    whatsappPrefill: string | null;
    tripadvisorWidgetId: string | null;
    /**
     * Cloudflare Turnstile's site key, which is public by design — it is
     * printed into every page that shows the check. Null when the panel has
     * no Turnstile keys, and then the forms show no check and the panel asks
     * for none. Served from here rather than set on the website so the key
     * and its secret are configured together, in one place: a site that
     * showed no check to a panel that demanded one would refuse every
     * enquiry.
     */
    turnstileSiteKey: string | null;
  };
  /** Live and upcoming bars for the top of the page, in the office's order. */
  announcements: ApiAnnouncement[];
  /** Live and upcoming banners, both placements, in the office's order. */
  banners: ApiBanner[];
  /**
   * The departures the office chose for the pop-up: published, not cancelled,
   * not yet started, soonest first, at most six. On the site payload rather
   * than an endpoint of its own because the pop-up is drawn by the layout on
   * every page, exactly as the banners are.
   */
  upcomingDepartures: ApiUpcomingDeparture[];
  /** The departures pop-up's timing, from the panel's Departures screen. */
  departuresPopup: ApiPopupTiming;
  /** The thin upcoming-trips strip above every page, from the Departures screen. */
  departuresStrip: ApiDeparturesStrip;
  /** How quickly the site moves, from the panel's Settings → Motion. */
  motion: ApiMotion;
}

/**
 * The pace of the website's movement, which the office sets.
 *
 * Only the movement a visitor waits on: words and photographs appearing as
 * they scroll, and the glide down a journey's page to its dates or its
 * enquiry form. The slow ambient drift of the backgrounds is design, not wait,
 * and stays where the design put it. A visitor who asked their device for
 * reduced motion gets none of it, whatever is set here.
 */
export interface ApiMotion {
  /** How long a paragraph or photograph takes to appear, in seconds. The design's own is 1.8. */
  revealSeconds: number;
  /**
   * How far apart the items of one group appear, as a percentage of the
   * design's spacing — 100 is as designed, 0 is all at once.
   */
  staggerPercent: number;
  /** How long the glide down a journey's page to a section takes, in seconds. */
  glideSeconds: number;
}

/* -------------------------------------------------------------------------- */
/*  Announcements and banners                                                  */
/* -------------------------------------------------------------------------- */

/**
 * When a notice runs, and where.
 *
 * Sent with every notice that has not yet ended — including ones that have not
 * started — because the website is prerendered: a page built at nine has to be
 * able to show, at ten, the offer that starts at ten, without a rebuild in
 * between. The website compares these against the visitor's clock.
 *
 * `showOn` and `hideOn` are paths; a trailing `/*` matches everything below
 * it. An empty `showOn` is every page.
 */
export interface ApiNoticeSchedule {
  /** ISO 8601, or null for "from whenever it was switched on". */
  startsAt: string | null;
  /** ISO 8601, or null for "until it is switched off". */
  endsAt: string | null;
  showOn: string[];
  hideOn: string[];
}

export type ApiNoticeTone = 'general' | 'offer' | 'advisory' | 'festival';

/**
 * How often a visitor sees a notice again: a pop-up after it has opened, an
 * announcement after it has been closed. An edit always shows it once more.
 */
export type ApiNoticeFrequency = 'once' | 'session' | 'daily' | 'always';

/** When a pop-up opens and how often it comes back. */
/** Each null is the design's own colour for that part of the strip. `#rrggbb` otherwise. */
export interface ApiStripColours {
  background: string | null;
  text: string | null;
  /** The label chip and the link. */
  accent: string | null;
}

export interface ApiDeparturesStrip {
  /** Off draws nothing; so does on with no departures. */
  enabled: boolean;
  label: string;
  linkLabel: string;
  colours: ApiStripColours;
  /**
   * What it takes turns showing, soonest first: the pop-up's departures or
   * every upcoming one, as the office chose. Empty when it is off.
   */
  departures: ApiUpcomingDeparture[];
}

export interface ApiPopupTiming {
  frequency: ApiNoticeFrequency;
  /** Seconds after the page began to load. 0 is as soon as it can. */
  delaySeconds: number;
}

export interface ApiAnnouncement extends ApiNoticeSchedule {
  id: string;
  /**
   * Changes whenever the row does. A visitor who closed an announcement is
   * shown it again once the office has edited it, because it is then a
   * different thing to say.
   */
  version: string;
  tone: ApiNoticeTone;
  label: string | null;
  /** Rich text as stored. The website sanitises it before drawing it. */
  message: string;
  href: string | null;
  linkLabel: string | null;
  dismissible: boolean;
  /** Once closed, when it comes back. */
  frequency: ApiNoticeFrequency;
}

export type ApiBannerPlacement = 'page-end' | 'popup';
export type ApiBannerLayout = 'image-left' | 'image-right' | 'backdrop';
export type ApiBannerTheme = 'paper' | 'mist' | 'ink';

export interface ApiBanner extends ApiNoticeSchedule {
  id: string;
  /** As on an announcement: a pop-up closed once opens again after an edit. */
  version: string;
  placement: ApiBannerPlacement;
  layout: ApiBannerLayout;
  theme: ApiBannerTheme;
  eyebrow: string | null;
  heading: string;
  /** Rich text as stored. */
  body: string;
  image: ApiImage | null;
  href: string | null;
  linkLabel: string | null;
  secondaryHref: string | null;
  secondaryLabel: string | null;
  /** A pop-up's timing. Sent for both placements; the page end ignores it. */
  popup: ApiPopupTiming;
}

/* -------------------------------------------------------------------------- */
/*  Trips                                                                      */
/* -------------------------------------------------------------------------- */

export type TripType = 'mindfulness' | 'meditation' | 'festival' | 'trekking';
export type Difficulty = 'Gentle' | 'Moderate' | 'Demanding';
export type SeasonKey = 'spring' | 'summer' | 'autumn' | 'winter';
/**
 * The silhouettes the design system can draw.
 *
 * The first seven are building types. The eight after them name a single place
 * each — Taktsang, Punakha, Jakar, Trongsa, Mongar, Pemagatshel, Trashigang
 * and Gasa — because those dzongs read as themselves rather than as a generic
 * dzong, and the destinations pages and the menu map use them. All fifteen are
 * in the admin's `SiteIcon` enum, so the office can pick any of them.
 */
export type SiteIconName =
  | 'dzong'
  | 'chorten'
  | 'stupa'
  | 'monastery'
  | 'pavilion'
  | 'dzong-long'
  | 'buddha'
  | 'taktsang'
  | 'punakha'
  | 'jakar'
  | 'trongsa'
  | 'mongar'
  | 'pemagatshel'
  | 'trashigang'
  | 'gasa';

export interface ApiItineraryDay {
  /**
   * Null on a rest day.
   *
   * The number is *computed* by the admin from position, never stored. An
   * itinerary with a day inserted at the front is an itinerary where every
   * stored number is now wrong, and the office should not have to renumber
   * fourteen rows to add an arrival day.
   */
  day: number | null;
  rest: boolean;
  title: string;
  /** "Paro · 2,280 m · 4 h drive". */
  meta: string | null;
  body: string | null;
  images: ApiImage[];
}

/** A heading over some of a journey's questions. */
export interface ApiTripFaqGroup {
  title: string;
  blurb: string | null;
  items: ApiTripFaq[];
}

/** What a journey costs at a given party size. */
export interface ApiPricingTier {
  label: string;
  minPeople: number;
  /** Null is "and above" — the last tier has no ceiling. */
  maxPeople: number | null;
  priceUsd: number;
  wasPriceUsd: number | null;
  note: string | null;
}

/** One of the figures under the title, beyond the fixed five. */
export interface ApiTripStat {
  label: string;
  value: string;
  note: string | null;
}

/** A point on the walking profile. `day` is the number the itinerary shows. */
export interface ApiElevationPoint {
  day: number;
  label: string;
  metres: number;
}

export interface ApiTripFaq {
  question: string;
  answer: string;
}

export interface ApiTripGalleryItem {
  image: ApiImage;
  /** CSS aspect ratio for the masonry cell, e.g. `3/4`. */
  ratio: string | null;
  /** Grid span hint the design's strip uses, e.g. `2`. */
  width: string | null;
}

/** A dated departure with places on it. Absent from the design; additive. */
export interface ApiDeparture {
  id: string;
  startDate: string;
  endDate: string;
  priceUsd: number;
  /** Null where the office does not publish capacity. */
  placesTotal: number | null;
  placesLeft: number | null;
  status: 'OPEN' | 'GUARANTEED' | 'FEW_PLACES' | 'CLOSED' | 'CANCELLED';
  note: string | null;
  /**
   * A fixed departure runs on this date whoever books it.
   *
   * The rest are "we will find a date together", which is how most of these
   * journeys are sold — so the site lists the fixed ones as a calendar and
   * leaves the others as an invitation to write.
   */
  isFixed: boolean;
  /** Struck through beside the price, for an early-booking rate. */
  wasPriceUsd: number | null;
  /**
   * Whether the office is taking registrations for it, as far as the panel can
   * say: not closed, not cancelled, and not marked as having no places left.
   *
   * The date is the website's to check as well, against the visitor's clock —
   * the page may have been built yesterday, and a departure that left this
   * morning must stop offering a Register button this morning. The panel
   * refuses one either way.
   */
  registrationOpen: boolean;
  /** For the departure's card. Null: the journey's excerpt. */
  summary: string | null;
  /** For the departure's card. Null: the journey's hero. */
  image: ApiImage | null;
  /**
   * Who leads it. Null where nobody is chosen yet, or the person chosen has
   * been unpublished — the site never names somebody the office has taken
   * down, and says nothing rather than "to be confirmed".
   */
  guide: ApiPerson | null;
}

/**
 * A departure with enough of its journey to stand on its own — the
 * "coming departures" pop-up, which is drawn on every page and so cannot
 * reach for the journey page's record.
 */
export interface ApiUpcomingDeparture extends ApiDeparture {
  trip: {
    slug: string;
    title: string;
    excerpt: string;
    /** Ordered destination names, joined with a middot by the website. */
    regions: string[];
    durationDays: number;
    heroImage: ApiImage | null;
  };
}

export interface ApiTrip {
  slug: string;
  title: string;
  excerpt: string;
  type: TripType;
  /** Ordered destination names, joined with a middot by the website. */
  regions: string[];
  destinationSlugs: string[];
  durationDays: number;
  nights: number;
  highPointMetres: number;
  difficulty: Difficulty;
  priceFromUsd: number;
  /** ISO 4217. Bhutan quotes in dollars and always has. */
  priceCurrency: string;
  /** Rich text: what the price includes, under the figure. */
  priceNote: string | null;
  /** Empty where one price covers every party size. */
  pricingTiers: ApiPricingTier[];
  /** "Spring and autumn". Prose, because the real answer is not a month range. */
  seasonLabel: string;
  seasonKeys: SeasonKey[];
  paceNote: string;
  /** "A journey of eleven days". The line under the title on the trip page. */
  journeyLabel: string;
  groupSizeMin: number | null;
  groupSizeMax: number | null;
  heroImage: ApiImage | null;
  /**
   * The large photograph beside the overview, and the small one inset into its
   * corner.
   *
   * Two fields rather than a list, because the design draws exactly two in
   * fixed shapes — a 4/5 portrait with a 3/4 one offset into its bottom-right
   * corner — and a list of unknown length would have to be truncated by
   * whatever renders it. Either may be null: the main one falls back to the
   * hero, and with no inset chosen the page draws the single photograph.
   */
  overviewImage: ApiImage | null;
  overviewInsetImage: ApiImage | null;
  /** The route drawn on a map. A picture, not a live map. */
  routeMap: ApiImage | null;
  /**
   * The full-bleed band above the itinerary — "On the trail".
   *
   * Null where the office switched it off or left it empty, and that is the
   * whole decision: unlike `sections` below, nothing else on the page reads
   * this photograph or these words, so there is nothing for the website to do
   * with a band it is not drawing. Resolving it here keeps the rule in one
   * place rather than in two that have to agree.
   */
  trail: ApiTripTrail | null;
  /** A film, where there is one. Rendered as a façade, never as an iframe. */
  videoUrl: string | null;
  /**
   * The opening paragraphs, as one rich-text document.
   *
   * An array of plain paragraphs until the office pointed out that a journey's
   * opening was the only long-form field on the site that could not carry a
   * link to the monastery it names, or a photograph, or a list. It is now the
   * same column type and the same editor as an itinerary day, a page band and
   * a journal entry — and the same `renderStoredRichText` on the way out, so a
   * journey written before the change still renders as the paragraphs it was.
   */
  overview: string | null;
  /** Beyond the fixed five. Usually empty. */
  stats: ApiTripStat[];
  /** Empty for everything but the trekking journeys. */
  elevationProfile: ApiElevationPoint[];
  highlights: string[];
  itinerary: ApiItineraryDay[];
  included: string[];
  excluded: string[];
  /**
   * The questions with no heading, which render first.
   *
   * Split from `faqGroups` rather than given a nullable `group`, because the
   * page draws them differently — these have no heading above them at all —
   * and a renderer that has to filter a flat list by a null field is a
   * renderer that will one day forget to.
   */
  faq: ApiTripFaq[];
  faqGroups: ApiTripFaqGroup[];
  gallery: ApiTripGalleryItem[];
  departures: ApiDeparture[];
  /**
   * Which of the optional bands the page draws, as the office set them.
   *
   * Sent as well as the lists below rather than instead of them, because the
   * gallery is also the journey's pictures in its structured data — hiding the
   * band is not the same as having no photographs.
   */
  sections: ApiTripSections;
  /** The places on the route that have pages, in route order. */
  destinations: ApiDestinationSummary[];
  /**
   * The culture seen on the way.
   *
   * The pieces the office chose on the journey, or — where it chose none —
   * those linked to the places on its route. Empty when `sections.culture` is
   * off, since nothing would draw them.
   */
  culture: ApiCultureSummary[];
  /** Journal entries: the ones linked to the journey, or else about its route. */
  posts: ApiPostSummary[];
  /**
   * Other journeys to offer at the foot of this one.
   *
   * The office's choice in its order, or the next few in catalogue order when
   * it made none. Resolved here, not on the site, so that a hidden or deleted
   * journey never reaches a card.
   */
  related: ApiTripSummary[];
  featured: boolean;
  seo: ApiSeo;
}

/**
 * The band above the itinerary: a photograph, and the words over it.
 *
 * The photograph is not nullable, because a parallax band with no photograph
 * is a scrim over nothing — so a journey with no picture chosen has no band,
 * which is what a null `trail` says. The three pieces of copy are each
 * optional: the design draws whichever of them is there, and an office that
 * wants a photograph and a heading and no paragraph should get that rather
 * than a sentence it was made to invent.
 */
export interface ApiTripTrail {
  eyebrow: string | null;
  title: string | null;
  body: string | null;
  image: ApiImage;
}

/** The journey page's optional bands. Each is drawn only when it has something in it. */
export interface ApiTripSections {
  gallery: boolean;
  destinations: boolean;
  culture: boolean;
  journal: boolean;
  related: boolean;
}

/** The list payload. Everything a `TrekCard` renders and nothing more. */
export interface ApiTripSummary {
  slug: string;
  title: string;
  excerpt: string;
  type: TripType;
  regions: string[];
  durationDays: number;
  nights: number;
  highPointMetres: number;
  difficulty: Difficulty;
  priceFromUsd: number;
  seasonLabel: string;
  journeyLabel: string;
  heroImage: ApiImage | null;
  featured: boolean;
}

/* -------------------------------------------------------------------------- */
/*  The rest of the catalogue                                                  */
/* -------------------------------------------------------------------------- */

/* -------------------------------------------------------------------------- */
/*  Where we go, Culture, Journal                                              */
/* -------------------------------------------------------------------------- */

/**
 * The three sections, and the one rule between them: nothing appears in two.
 *
 * - **Where we go** answers *where can I go?* A valley — Paro — or a place
 *   inside one — Taktsang. One type at two scales; `parentSlug` says which.
 * - **Culture** answers *what makes Bhutan Bhutan?* Tshechu, dzongs, the
 *   thirteen arts. Not a place: a dzong in general is culture, Punakha Dzong
 *   is a destination.
 * - **The journal** answers *what should I read?* Dated editorial on one of
 *   four shelves. An entry can be *about* Paro or about dzongs; it links to
 *   those pages rather than describing them again.
 *
 * Every record carries its `path`, computed by the panel. A place's URL
 * depends on its valley's slug, and the website working that out a second
 * time is a second place for `/destinations/paro/taktsang` to be spelt.
 */

/** Just enough to link to a page: a breadcrumb, a chip, an entry's "about". */
export interface ApiPageRef {
  slug: string;
  title: string;
  path: string;
}

/** A valley or a place, as a card draws it. */
export interface ApiDestinationSummary {
  slug: string;
  name: string;
  path: string;
  /** Null for a valley. A place names the valley it is in. */
  parentSlug: string | null;
  icon: SiteIconName;
  /** One line. "Taktsang, Kichu and Dungtse Lhakhang". */
  blurb: string;
  /** The sentence under the title. */
  standfirst: string;
  image: ApiImage | null;
  /** Journeys offered there, in the order the destination offers them. */
  tripSlugs: string[];
  altitudeMetres: number | null;
  latitude: number | null;
  longitude: number | null;
  /** A valley's places, in order. Always empty on a place. */
  places: ApiPageRef[];
}

/** A destination's own page. */
export interface ApiDestination extends ApiDestinationSummary {
  /** Rich text. Sanitised by the website before it is rendered. */
  body: string;
  parent: ApiPageRef | null;
  /** The places inside a valley, as cards. Empty on a place. */
  placeCards: ApiDestinationSummary[];
  /** The culture a traveller sees here. */
  culture: ApiCultureSummary[];
  /** Journal entries about this place. */
  posts: ApiPostSummary[];
  seo: ApiSeo;
}

/** A culture piece, as a card draws it. */
export interface ApiCultureSummary {
  slug: string;
  title: string;
  path: string;
  standfirst: string;
  icon: SiteIconName;
  image: ApiImage | null;
}

/** A culture piece's own page. */
export interface ApiCultureArticle extends ApiCultureSummary {
  /** Rich text. Sanitised by the website before it is rendered. */
  body: string;
  /** Where to see it. */
  destinations: ApiDestinationSummary[];
  /** Journal entries that explain more of it. */
  posts: ApiPostSummary[];
  seo: ApiSeo;
}

/**
 * The four shelves of the journal, in the order the tabs show them.
 *
 * Keys are URL segments — `/journal/category/travel-guides` — and the labels
 * are the tab names. They live here rather than in a row because a fifth shelf
 * is a design decision, not something added on a Tuesday, and because both
 * apps have to call them the same thing.
 */
export const JOURNAL_CATEGORIES = [
  {
    key: 'journeys',
    label: 'Journeys',
    description: 'Travel stories and itineraries, told after the fact.',
  },
  {
    key: 'travel-guides',
    label: 'Travel guides',
    description: 'The practical side: permits, seasons, what it costs and what to bring.',
  },
  {
    key: 'experiences',
    label: 'Experiences',
    description: 'Things to do in Bhutan, and what they are actually like.',
  },
  {
    key: 'stories',
    label: 'Stories',
    description: 'People, places and perspectives.',
  },
] as const;

export type JournalCategory = (typeof JOURNAL_CATEGORIES)[number]['key'];

export function journalCategoryLabel(key: JournalCategory): string {
  return JOURNAL_CATEGORIES.find((category) => category.key === key)?.label ?? key;
}

export interface ApiActivity {
  slug: string;
  name: string;
  blurb: string;
  icon: SiteIconName;
  image: ApiImage | null;
  examples: string[];
  tripSlugs: string[];
  seo: ApiSeo;
}

export interface ApiSeason {
  key: SeasonKey;
  monthsLabel: string;
  name: string;
  headline: string;
  summary: string;
  detail: string;
  image: ApiImage | null;
}

export interface ApiGalleryImage {
  image: ApiImage;
  caption: string;
  ratio: string;
}

export interface ApiReflection {
  id: string;
  quote: string;
  name: string;
  detail: string | null;
  tripSlug: string | null;
  featured: boolean;
}

/* -------------------------------------------------------------------------- */
/*  Journal                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * A journal body: one rich-text document, as HTML.
 *
 * It was a union of typed blocks — a paragraph, a heading, a list, a quote, a
 * photograph, a facts table — each edited in its own little form. That shape
 * was chosen so the design could draw each kind its own way and nothing could
 * express markup the design had no styles for.
 *
 * It cost more than it bought. Writing an entry meant deciding which box each
 * sentence went in before writing the sentence; a photograph could not sit in
 * the middle of a paragraph; a table had two columns or it did not exist; and
 * every *other* long-form field on this site — a journey's overview, an
 * itinerary day, a page band, a teacher's biography — had already moved to the
 * rich-text editor and was one HTML string. The journal was the last field
 * being edited a different way from all the others.
 *
 * What replaces the closed union is not "anything goes". The editor emits a
 * fixed vocabulary, and `apps/web/src/lib/rich-text.ts` rebuilds the body from
 * an allowlist of the elements it may contain, dropping everything else — so a
 * `<h1 style="color:red">` pasted from a Word document still cannot reach a
 * page. The guarantee moved from the type to the renderer, where it also
 * covers the eleven other fields that were already HTML.
 *
 * A photograph inside a body is a `<figure data-media-id="…">`. The id is what
 * is stored; `src` and the fallback `alt` are filled in from the media row on
 * the way out, so replacing or re-describing a photograph in the library still
 * reaches every entry that used it.
 */
export interface ApiPost {
  slug: string;
  title: string;
  standfirst: string;
  /** ISO date. Sorting and `<time dateTime>` both read this. */
  date: string;
  category: JournalCategory;
  heroImage: ApiImage | null;
  /** Rich text. Sanitised by the website before it is rendered. */
  body: string;
  author: { name: string; role: string | null; avatar: ApiImage | null } | null;
  tags: string[];
  relatedTripSlugs: string[];
  /** The places it is about, and the culture it explains. Links, not copies. */
  destinations: ApiDestinationSummary[];
  culture: ApiCultureSummary[];
  /** Minutes, computed by the admin so both apps say the same number. */
  readingMinutes: number;
  seo: ApiSeo;
}

export interface ApiPostSummary {
  slug: string;
  title: string;
  path: string;
  standfirst: string;
  date: string;
  category: JournalCategory;
  /** The places it is about, for the line above the title. */
  places: ApiPageRef[];
  heroImage: ApiImage | null;
  readingMinutes: number;
}

/* -------------------------------------------------------------------------- */
/*  Pages                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * A section of an editorial page.
 *
 * A closed union rather than a free block builder. The design composes About,
 * Terms and Travellers' information from a fixed vocabulary of bands, and an
 * editor who can invent an eleventh section type is an editor who can build a
 * page the design has no styles for.
 */
export type ApiPageSection =
  | {
      kind: 'prose';
      eyebrow: string | null;
      title: string | null;
      body: string;
      /** The fragment this band answers to. Null means "from the title". */
      anchor: string | null;
    }
  | {
      kind: 'points';
      eyebrow: string | null;
      title: string | null;
      lead: string | null;
      points: { title: string; body: string; icon: SiteIconName | null }[];
    }
  | {
      kind: 'facts';
      title: string | null;
      rows: [label: string, value: string][];
    }
  | {
      kind: 'faq';
      title: string | null;
      items: ApiTripFaq[];
    }
  | {
      kind: 'figure';
      image: ApiImage;
      caption: string | null;
      /** `full` breaks the container; `inset` stays within it. */
      width: 'full' | 'inset';
    }
  | {
      kind: 'gallery';
      title: string | null;
      items: ApiTripGalleryItem[];
    }
  | {
      kind: 'reflections';
      title: string | null;
      reflectionIds: string[];
    }
  | {
      kind: 'trips';
      eyebrow: string | null;
      title: string | null;
      lead: string | null;
      tripSlugs: string[];
    }
  | {
      kind: 'cta';
      title: string;
      lead: string | null;
      label: string;
      href: string;
      /** The dark `Band` treatment, or plain on the page's own white. */
      band: boolean;
    }
  | {
      kind: 'people';
      title: string | null;
      lead: string | null;
      personIds: string[];
    };

export interface ApiPage {
  slug: string;
  path: string;
  title: string;
  eyebrow: string | null;
  lead: string | null;
  /** A quiet closing line on a reference page. "Last revised for the 2026 season." */
  note: string | null;
  heroImage: ApiImage | null;
  sections: ApiPageSection[];
  seo: ApiSeo;
}

/**
 * Where somebody sits on the About page, in the order the page prints them.
 * The label is the heading over the group, and a group with nobody in it
 * prints no heading.
 */
export const PERSON_GROUPS = [
  { key: 'FOUNDER', label: 'Founder', plural: 'Founders' },
  { key: 'LEADERSHIP', label: 'Leadership', plural: 'Leadership' },
  { key: 'GUIDE', label: 'Guide', plural: 'Guides' },
  { key: 'TEAM', label: 'The office', plural: 'The office' },
] as const;

export type PersonGroup = (typeof PERSON_GROUPS)[number]['key'];

/** The heading over a group: "Founder" for one founder, "Founders" for two. */
export function personGroupHeading(key: PersonGroup, count: number): string {
  const group = PERSON_GROUPS.find((entry) => entry.key === key);
  if (!group) return key;
  return count === 1 ? group.label : group.plural;
}

/** The kinds of credential, in the order a person's page prints them. */
export const CREDENTIAL_KINDS = [
  { key: 'LICENCE', label: 'Licences' },
  { key: 'CERTIFICATE', label: 'Certificates' },
  { key: 'AWARD', label: 'Awards' },
] as const;

export type CredentialKind = (typeof CREDENTIAL_KINDS)[number]['key'];

/**
 * A person as a card prints them — on the About page, in a `people` band, as
 * a departure's guide. `ApiPersonProfile` is the whole of them, for their page.
 */
export interface ApiPerson {
  id: string;
  slug: string;
  name: string;
  role: string;
  group: PersonGroup;
  /** One sentence for the card. Null falls back to nothing, not to the bio. */
  summary: string | null;
  bio: string;
  photo: ApiImage | null;
  hometown: string | null;
  /** The year they started guiding, or joined. */
  since: number | null;
  languages: string[];
  specialities: string[];
  socials: ApiSocialLink[];
  /** False keeps them on departures and pages, but off the About page's team
   * and without a page of their own. */
  onAbout: boolean;
}

export interface ApiCredential {
  id: string;
  kind: CredentialKind;
  title: string;
  issuer: string | null;
  year: number | null;
  note: string | null;
  /** A scan of the licence or certificate, a photograph of the award. */
  image: ApiImage | null;
}

/** A person's own page, `/about/team/<slug>`. */
export interface ApiPersonProfile extends ApiPerson {
  gallery: ApiImage[];
  credentials: ApiCredential[];
  /**
   * Their page's SEO tab. Empty fields fall back on the site: the title to
   * "Name, role", the description to `summary`, the picture to `photo`.
   */
  seo: ApiSeo;
}

/* -------------------------------------------------------------------------- */
/*  Discovery                                                                  */
/* -------------------------------------------------------------------------- */

export interface ApiSitemapEntry {
  path: string;
  lastModified: string;
  changeFrequency: ApiSeo['sitemapChangeFreq'];
  priority: number;
}

export interface ApiRedirect {
  source: string;
  target: string;
  permanent: boolean;
}

/* -------------------------------------------------------------------------- */
/*  Enquiries — the one thing the website writes                               */
/* -------------------------------------------------------------------------- */

export type EnquirySource = 'contact' | 'trip-detail' | 'drawer' | 'newsletter';

/**
 * What an enquiry may hold, checked by the form, the website's route and the
 * panel alike.
 *
 * Values and one function in a package that is otherwise types, because these
 * are the shape of what crosses the boundary as much as `adults: number` is:
 * a form that allows 120 adults to a panel that allows 100 is the
 * `adults`-as-a-string failure again — the traveller is told to fix a field
 * the form said was fine.
 */
export const ENQUIRY_LIMITS = {
  adults: { min: 0, max: 100 },
  children: { min: 0, max: 50 },
  /** In words, not characters: what a person writing can actually count. */
  messageWords: 500,
  /** E.164 allows fifteen digits; seven is the shortest real national number. */
  phoneDigits: { min: 7, max: 15 },
} as const;

/** Words as `ENQUIRY_LIMITS.messageWords` counts them: runs of non-space. */
export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

/**
 * A telephone number as a person types one: digits, with spaces, dashes,
 * dots and brackets between them and an optional leading `+`.
 */
export function isPhoneNumber(text: string): boolean {
  if (!/^\+?[\d\s().-]+$/.test(text)) return false;
  const digits = text.replace(/\D/g, '').length;
  return digits >= ENQUIRY_LIMITS.phoneDigits.min && digits <= ENQUIRY_LIMITS.phoneDigits.max;
}

export interface ApiEnquiryInput {
  name: string;
  email: string;
  country?: string;
  phone?: string;
  tripSlug?: string;
  /**
   * The dated departure, when the enquiry came from a Register button. The
   * panel refuses it when that departure has started, closed, been cancelled
   * or unpublished, or belongs to a different journey from `tripSlug`.
   */
  departureId?: string;
  travellers?: string;
  adults?: number;
  children?: number;
  preferredDates?: string;
  message?: string;
  restDays?: boolean;
  source: EnquirySource;
  /** Must arrive empty. A bot filled it in. */
  honeypot?: string;
  /**
   * The Turnstile token the form's check produced. Required by the panel
   * whenever it has Turnstile keys, and good for one verification only.
   */
  captchaToken?: string;
  /** Where the enquiry was made, for attribution. */
  pagePath?: string;
  utm?: Record<string, string>;
}

export interface ApiEnquiryResult {
  id: string;
  reference: string;
  /**
   * What is left of today's provider allowance, answered by the panel because
   * the panel is the only side that can count it — the messages are rows in
   * its table. The website reads it to decide whether to hand anything over,
   * and when the panel could not be reached there is no allowance to consult
   * and the message goes: an unreachable panel is the one moment mail is the
   * *only* way an enquiry reaches anybody.
   */
  mail: { cap: number; remaining: number };
}

/* -------------------------------------------------------------------------- */
/*  Email — rendered and sent by the website, recorded by the panel            */
/* -------------------------------------------------------------------------- */

export type ApiEmailKind =
  | 'ENQUIRY_ACKNOWLEDGEMENT'
  | 'ENQUIRY_NOTIFICATION'
  | 'NEWSLETTER_WELCOME'
  | 'NEWSLETTER_CONFIRM'
  | 'PASSWORD_RESET';

/**
 * How a send ended, as the website reports it.
 *
 * Four of the panel's ten, and deliberately: everything after `SENT` —
 * delivered, opened, bounced — is something only a provider webhook knows, and
 * that webhook arrives at the panel. A website that could report `DELIVERED`
 * would be a website claiming to know something it cannot.
 */
export type ApiEmailStatus = 'QUEUED' | 'SENT' | 'FAILED' | 'SKIPPED';

/** The words one kind of message is made of, exactly as the office wrote them. */
export interface ApiEmailTemplate {
  kind: ApiEmailKind;
  name: string;
  isActive: boolean;
  subject: string;
  preheader: string;
  eyebrow: string;
  heading: string;
  intro: string;
  closing: string;
  summaryLabel: string;
  notesLabel: string;
  buttonLabel: string;
  buttonUrl: string;
  signOff: string;
  footNote: string;
  /** The panel's row id, carried back on the report so the log can link them. */
  id: string;
}

/** Who is sending, resolved from the one company record. */
export interface ApiEmailIdentity {
  name: string;
  email: string;
  phone: string;
  siteUrl: string;
  addressLine: string;
  /** Absolute URL to a small logo, or blank. */
  logoUrl: string;
}

/**
 * Everything the website needs to write an enquiry's two messages itself.
 *
 * Read like any other content — tagged, cached for the hour, dropped when the
 * office edits the wording — which is the whole point: the copy in this
 * payload is the last copy the panel published, and it is still on the website
 * when the panel is not there to be asked.
 */
export interface ApiEnquiryMail {
  identity: ApiEmailIdentity;
  /** "Personally, within two days." A token the templates may reference. */
  replyPromise: string;
  /** The office's two switches. Off means that message is not written at all. */
  notifyOffice: boolean;
  acknowledgeTraveller: boolean;
  /** Active templates only, so an inactive one cannot be sent by accident. */
  templates: ApiEmailTemplate[];
}

/**
 * One message the website has already dealt with, on its way to the log.
 *
 * `html` and `text` are the rendered bodies verbatim rather than a template id
 * and its inputs, because the record has to survive the template being edited
 * next week — it is the answer to "what did this person actually receive".
 */
export interface ApiEmailRecord {
  kind: ApiEmailKind;
  templateId: string | null;
  toEmail: string;
  toName: string | null;
  fromEmail: string;
  replyTo: string | null;
  subject: string;
  html: string;
  text: string;
  enquiryId: string | null;
  status: ApiEmailStatus;
  /** The provider's own id. Null unless it accepted the message. */
  providerId: string | null;
  error: string | null;
  sentAt: string | null;
}

export interface ApiEmailReport {
  messages: ApiEmailRecord[];
}

export interface ApiEmailReportResult {
  recorded: number;
}
