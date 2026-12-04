'use client'

import { usePathname } from 'next/navigation'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  Button,
  Checkbox,
  Footer,
  InquiryDrawer,
  Input,
  NavBar,
  Select,
  Toast,
  type FooterColumn,
  type NavItem,
} from '@/design-system'
import { Dignities, Halo } from '@/motion'
import { ENQUIRY_LIMITS, countWords } from '@lotuspeak/api-contracts'
import { enquiryErrors } from '@/lib/enquiry-rules'
import { sendEnquiry } from '@/lib/send-enquiry'
import type { Departure, Destination, SiteSettings, Trip } from '@/content/types'
import { departureDates, languageList } from '@/lib/departures'
import { AnnouncementBar } from './AnnouncementBar'
import { BannerPopup, PageEndBanners } from './Banners'
import { Captcha } from './Captcha'
import { UpcomingDeparturesPopup } from './UpcomingDepartures'
import { WhatsAppFloat } from './WhatsAppFloat'

/** What a Register button hands the drawer: the journey, and the date on it. */
export type Registration = { tripSlug: string; tripTitle: string; departure: Departure }

type DrawerCtx = {
  open: (tripSlug?: string) => void
  /**
   * The same drawer, opened for one dated departure. The journey is fixed and
   * the dates and the guide are shown at the top of the form; what is sent is
   * an ordinary enquiry with the departure's id on it.
   */
  register: (registration: Registration) => void
  notify: (message: string) => void
  /** The company's email, for a form to offer when its enquiry did not arrive. */
  email: string
  /** Turnstile's site key, or null when the panel asks for no check. */
  captchaSiteKey: string | null
}
const Ctx = createContext<DrawerCtx>({
  open: () => {},
  register: () => {},
  notify: () => {},
  email: '',
  captchaSiteKey: null,
})

/** Any CTA anywhere can open the enquiry drawer or raise the toast. */
export function useInquiry() {
  return useContext(Ctx)
}

/**
 * Routes that open with a full-bleed photograph and need white-on-image nav.
 *
 * Culture pieces, valleys and places open with the same `CoverImage` as a
 * journal entry, and were missing here — an ink nav on a photograph.
 */
const INVERSE = (path: string) =>
  path === '/' ||
  path === '/culture' ||
  path === '/destinations' ||
  /^\/trips\/[^/]+$/.test(path) ||
  /^\/culture\/[^/]+$/.test(path) ||
  /^\/destinations\/[^/]+(\/[^/]+)?$/.test(path) ||
  /^\/journal\/[^/]+$/.test(path)

export function SiteChrome({
  settings,
  trips,
  destinations,
  renderedAt,
  children,
}: {
  settings: SiteSettings
  trips: Pick<Trip, 'slug' | 'title' | 'durationDays'>[]
  /** The valleys, for the menu map's places to lead to. */
  destinations: Pick<Destination, 'name' | 'path'>[]
  /**
   * When the server rendered this page. Announcements and banners compare
   * their dates against it until the browser's own clock takes over, so the
   * server's HTML and the first client render agree (see `lib/notices.ts`).
   */
  renderedAt: number
  children: ReactNode
}) {
  const pathname = usePathname()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [preselect, setPreselect] = useState<string | undefined>()
  const [registration, setRegistration] = useState<Registration | null>(null)
  /**
   * Whether the office's own pop-up banner has opened on this page view.
   *
   * At most one pop-up a page view, and the office's banner goes first — it
   * is the thing somebody chose to say today. The departures pop-up waits a
   * little longer than the banner does, and stands down if the banner opened.
   */
  const [bannerPopupShown, setBannerPopupShown] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const notify = useCallback((message: string) => {
    setToast(message)
    setTimeout(() => setToast(null), 4000)
  }, [])

  const open = useCallback((tripSlug?: string) => {
    setRegistration(null)
    setPreselect(tripSlug)
    setDrawerOpen(true)
  }, [])

  /* Stable: BannerPopup's timer effect depends on it, and a new function each
     render would restart the six seconds every time this component did. */
  const onBannerPopup = useCallback(() => setBannerPopupShown(true), [])

  const register = useCallback((next: Registration) => {
    setRegistration(next)
    setPreselect(next.tripSlug)
    setDrawerOpen(true)
  }, [])

  const email = settings.contact.email
  const captchaSiteKey = settings.captchaSiteKey
  const ctx = useMemo(
    () => ({ open, register, notify, email, captchaSiteKey }),
    [open, register, notify, email, captchaSiteKey],
  )

  // Close the drawer on navigation, and start the next page with one pop-up to spend.
  useEffect(() => {
    setDrawerOpen(false)
    setBannerPopupShown(false)
  }, [pathname])

  const navItems: NavItem[] = settings.nav
  const active = navItems.find((i) => pathname === i.href || pathname.startsWith(i.href + '/'))?.label

  const journeyOptions = [
    ...trips.map((t) => ({ label: `${t.title}, ${t.durationDays} days`, value: t.slug })),
    { label: 'Not sure yet', value: 'unsure' },
  ]

  const { footer } = settings
  const columns: FooterColumn[] = footer.show.links ? footer.columns : []

  return (
    <Ctx.Provider value={ctx}>
      <Dignities />
      <Halo />

      <AnnouncementBar announcements={settings.announcements} pathname={pathname} renderedAt={renderedAt} />

      <NavBar
        items={navItems}
        active={active}
        cta={settings.navCta}
        inverse={INVERSE(pathname)}
        mapDestinations={destinations}
        pathname={pathname}
      />

      <div
        key={pathname}
        id="main"
        style={{ position: 'relative', zIndex: 1, animation: 'surface 1.6s var(--ease-settle) both' }}
      >
        {children}
      </div>

      <PageEndBanners banners={settings.banners} pathname={pathname} renderedAt={renderedAt} />

      <Footer
        brand={settings.brand}
        line={footer.note}
        columns={columns}
        address={footer.show.address ? settings.address.lines : []}
        mapUrl={settings.address.mapUrl}
        contacts={footer.show.contacts ? settings.contacts : []}
        socials={footer.show.socials ? settings.socials : []}
        copyright={footer.copyright}
        credit={footer.credit}
      />

      <InquiryDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        {...(registration ? { title: 'Register for these dates' } : {})}
        footer="No deposit, no obligation. Just a reply."
      >
        <DrawerForm
          /* Remounted for each registration and back, so a form that was
             registering for one date never sends that date's id with an
             ordinary enquiry, nor keeps the last date's journey selected. */
          key={registration ? `register-${registration.departure.id}` : `enquire-${preselect ?? ''}`}
          registration={registration}
          email={email}
          captchaSiteKey={captchaSiteKey}
          open={drawerOpen}
          options={journeyOptions}
          preselect={preselect}
          onSent={() => {
            setDrawerOpen(false)
            /* "Registered", not "your place is booked": a person in the
               office confirms the place, and the toast must not promise it. */
            notify(
              registration
                ? 'Registered. We will write back within two days to confirm your place.'
                : 'Sent. We will write back within two days.',
            )
          }}
          onFailed={notify}
        />
      </InquiryDrawer>

      <BannerPopup
        banners={settings.banners}
        pathname={pathname}
        renderedAt={renderedAt}
        suppressed={drawerOpen}
        onOpen={onBannerPopup}
      />

      <UpcomingDeparturesPopup
        departures={settings.upcomingDepartures}
        pathname={pathname}
        renderedAt={renderedAt}
        suppressed={drawerOpen || bannerPopupShown}
      />

      {settings.whatsapp && <WhatsAppFloat whatsapp={settings.whatsapp} pathname={pathname} trips={trips} />}

      {/* Bounded on the right as well as the left: the toast is inline-flex, so
          on a phone the sentence wraps inside the screen instead of running off
          it. On a wide screen it still hugs its text in the bottom corner —
          above the WhatsApp button where there is one, which shares the corner
          and would otherwise sit on top of the first words. */}
      <div
        style={{
          position: 'fixed',
          left: 32,
          right: 32,
          bottom: settings.whatsapp ? 104 : 32,
          zIndex: 200,
          pointerEvents: 'none',
        }}
      >
        <Toast open={!!toast} message={toast ?? ''} />
      </div>
    </Ctx.Provider>
  )
}

function DrawerForm({
  registration,
  email,
  captchaSiteKey,
  open,
  options,
  preselect,
  onSent,
  onFailed,
}: {
  registration: Registration | null
  email: string
  captchaSiteKey: string | null
  /** Whether the drawer is showing. The form stays mounted when it is not. */
  open: boolean
  options: { label: string; value: string }[]
  preselect?: string
  onSent: () => void
  onFailed: (message: string) => void
}) {
  const [pending, setPending] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [words, setWords] = useState(0)
  const [captchaReset, setCaptchaReset] = useState(0)

  return (
    <form
      noValidate
      style={{ display: 'grid', gap: 32 }}
      onSubmit={async (e) => {
        e.preventDefault()
        const form = e.currentTarget
        const data = Object.fromEntries(new FormData(form))
        const next = enquiryErrors(data, { captcha: captchaSiteKey !== null })
        setErrors(next)
        if (Object.keys(next).length > 0) {
          form.querySelector<HTMLElement>(`[name="${Object.keys(next)[0]}"]`)?.focus()
          return
        }

        setPending(true)
        const outcome = await sendEnquiry({ ...data, source: 'drawer' }, email)
        setPending(false)
        /* The token is spent whatever the answer was. */
        setCaptchaReset((n) => n + 1)
        /* A refused enquiry leaves the drawer open with the words still in it,
           so there is something to try again with. */
        if (!outcome.sent) {
          onFailed(outcome.message)
          return
        }
        onSent()
      }}
    >
      {/* First, for a registration: what is being registered for is the
          thing to confirm before typing anything. */}
      {registration && <RegistrationSummary registration={registration} />}
      <Input
        label="Your name"
        name="name"
        required
        placeholder="As it appears in your passport"
        autoComplete="name"
        error={errors.name}
      />
      <Input
        label="Email"
        name="email"
        type="email"
        required
        placeholder="you@example.com"
        autoComplete="email"
        error={errors.email}
      />
      {!registration && (
        <Select label="Which journey" name="tripSlug" options={options} defaultValue={preselect} />
      )}
      {registration && (
        <Input
          label="How many of you"
          name="adults"
          type="number"
          inputMode="numeric"
          min={ENQUIRY_LIMITS.adults.min}
          max={ENQUIRY_LIMITS.adults.max}
          step={1}
          placeholder="2"
          hint="Adults. Tell us about children below."
          error={errors.adults}
        />
      )}
      <Input
        label="What are you hoping for"
        name="message"
        multiline
        placeholder="A festival, a long walk, some quiet…"
        hint={`${words} of ${ENQUIRY_LIMITS.messageWords} words`}
        error={errors.message}
        onChange={(e) => setWords(countWords(e.currentTarget.value))}
      />
      <Checkbox label="I would like rest days written in" name="restDays" defaultChecked />
      {/* Only while the drawer is open. The form is mounted on every page,
          and a check drawn behind a closed drawer would load Cloudflare's
          script everywhere and spend its token's five minutes unseen. */}
      {captchaSiteKey && open && (
        <Captcha
          siteKey={captchaSiteKey}
          resetKey={captchaReset}
          error={errors.captchaToken}
          onChange={(ready) => ready && setErrors(({ captchaToken: _, ...rest }) => rest)}
        />
      )}
      <Button type="submit" disabled={pending}>
        {pending ? 'Sending' : 'Send'}
      </Button>
    </form>
  )
}

/**
 * The journey, the dates and the guide, at the top of a registration — in
 * place of the journey list, because the Register button already chose them.
 *
 * Three hidden fields carry the choice. `preferredDates` is the dates written
 * out, so the enquiry and both of its emails say which departure in the words
 * the traveller saw, with no change to either template.
 */
function RegistrationSummary({ registration }: { registration: Registration }) {
  const { departure, tripSlug, tripTitle } = registration
  const dates = departureDates(departure)
  const guide = departure.guide
  return (
    <div
      style={{
        display: 'grid',
        gap: 'var(--space-2)',
        paddingBottom: 'var(--space-5)',
        borderBottom: 'var(--hairline)',
      }}
    >
      <input type="hidden" name="tripSlug" value={tripSlug} />
      <input type="hidden" name="departureId" value={departure.id} />
      <input
        type="hidden"
        name="preferredDates"
        value={`${dates}${guide ? `, guided by ${guide.name}` : ''} (registered departure)`}
      />
      <span
        style={{
          fontSize: 'var(--text-micro)',
          letterSpacing: 'var(--tracking-label)',
          textTransform: 'uppercase',
          color: 'var(--text-muted)',
        }}
      >
        Journey and dates
      </span>
      <span style={{ fontSize: 'var(--text-lead)', color: 'var(--ink)' }}>{tripTitle}</span>
      <span>{dates}</span>
      {guide && (
        <span style={{ color: 'var(--text-muted)', fontSize: 'var(--text-small)' }}>
          Guided by {guide.name}
          {guide.languages.length > 0 && `, in ${languageList(guide.languages)}`}
        </span>
      )}
    </div>
  )
}
