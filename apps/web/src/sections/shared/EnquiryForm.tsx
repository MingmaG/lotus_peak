'use client'

import { Suspense, useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'next/navigation'
import { ENQUIRY_LIMITS, countWords } from '@lotuspeak/api-contracts'
import { Button, Checkbox, Input, Select } from '@/design-system'
import type { Departure } from '@/content/types'
import { canRegister, departureDates, usd } from '@/lib/departures'
import { enquiryErrors } from '@/lib/enquiry-rules'
import { sendEnquiry } from '@/lib/send-enquiry'
import { Captcha } from './Captcha'
import { useInquiry } from './SiteChrome'

/** No date chosen yet. */
const NO_DEPARTURE = ''
/** None of the set dates: the traveller wants dates of their own. */
const OWN_DATES = 'own'

/**
 * How many are coming, as five choices a thumb can hit. The words are what
 * the office reads in the enquiry; the number goes in `adults` as well, so a
 * registration can be checked against the places left.
 */
const PARTY = [
  { label: 'One', count: 1 },
  { label: 'Two', count: 2 },
  { label: 'Three', count: 3 },
  { label: 'Four', count: 4 },
  { label: 'Five or more', count: null },
] as const

export type EnquiryFormProps = {
  source: 'contact' | 'trip-detail'
  /** Trip detail pre-fills the journey and does not offer a choice. */
  fixedTrip?: { slug: string; title: string }
  tripOptions?: { label: string; value: string }[]
  /** Contact asks for adults/children; trip detail asks for a party size band. */
  variant?: 'full' | 'compact'
  /**
   * The journey's set dates. A traveller can register for one of them, or
   * say none suits and give their own. A Register button elsewhere on the
   * site arrives here with `?departure=<id>`, and that date is chosen.
   */
  departures?: Departure[]
  /** When the page was built, for the first render's idea of which dates are still open. */
  renderedAt?: number
}

export function EnquiryForm({
  source,
  fixedTrip,
  tripOptions,
  variant = 'compact',
  departures = [],
  renderedAt = 0,
}: EnquiryFormProps) {
  const { notify, email, captchaSiteKey } = useInquiry()
  const [choice, setChoice] = useState<string>(NO_DEPARTURE)
  const [party, setParty] = useState<string>('')
  /* The server's clock for the first render, the visitor's after it, so the
     list of dates hydrates as it was built and then drops any that have left. */
  const [now, setNow] = useState(renderedAt)
  useEffect(() => setNow(Date.now()), [])

  const open = departures.filter((departure) => canRegister(departure, now))
  const chosen = open.find((departure) => departure.id === choice) ?? null
  const size = PARTY.find((option) => option.label === party)
  const [pending, setPending] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [words, setWords] = useState(0)
  const [captchaReset, setCaptchaReset] = useState(0)

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const data = Object.fromEntries(new FormData(form)) as Record<string, string>

    const next = enquiryErrors(data, { captcha: captchaSiteKey !== null })
    setErrors(next)
    if (Object.keys(next).length > 0) {
      form.querySelector<HTMLElement>(`[name="${Object.keys(next)[0]}"]`)?.focus()
      return
    }

    setPending(true)
    const outcome = await sendEnquiry({
      ...data,
      source,
      tripSlug: fixedTrip?.slug ?? data.tripSlug,
    }, email)
    setPending(false)
    /* The token is spent whatever the answer was; the next attempt needs a
       fresh one, and a refusal keeps everything else that was written. */
    setCaptchaReset((n) => n + 1)

    /* The form is reset only once the server says it holds the enquiry —
       otherwise what the traveller wrote is cleared along with it. */
    if (!outcome.sent) {
      notify(outcome.message)
      return
    }

    form.reset()
    setWords(0)
    setParty('')
    /* "Registered", not "your place is booked": a person in the office
       confirms the place, and the message must not promise it. */
    notify(
      chosen
        ? 'Registered. We will write back within two days to confirm your place.'
        : 'Sent. We will write back within two days.',
    )
    setChoice(NO_DEPARTURE)
  }

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      style={
        variant === 'full'
          ? { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 24, maxWidth: 640 }
          : {
              /* Narrower padding on a phone, where 40px a side left a
                 320px screen 200px of form. */
              padding: 'clamp(var(--space-5), 6vw, var(--space-7))',
              /* `minmax(0, …)`: an implicit track is as wide as its widest
                 child's minimum, and a <select>'s minimum is its longest
                 option — a journey's full title, which pushed the form off a
                 narrow phone and gave the whole page a sideways scroll. */
              gridTemplateColumns: 'minmax(0, 1fr)',
              background: 'var(--surface-raised)',
              border: '1px solid var(--border-hairline)',
              borderRadius: 'var(--radius-sm)',
              display: 'grid',
              gap: 24,
            }
      }
    >
      {/* Honeypot — hidden from people, irresistible to bots. */}
      <div aria-hidden="true" style={{ position: 'absolute', left: -9999, width: 1, height: 1, overflow: 'hidden' }}>
        <label htmlFor="company">Company</label>
        <input id="company" name="company" tabIndex={-1} autoComplete="off" />
      </div>

      {fixedTrip && (
        <>
          <input type="hidden" name="tripSlug" value={fixedTrip.slug} />
          <div>
            <div
              style={{
                fontSize: 'var(--text-label)',
                fontWeight: 500,
                letterSpacing: 'var(--tracking-label)',
                textTransform: 'uppercase',
                color: 'var(--text-muted)',
                marginBottom: 10,
              }}
            >
              Journey
            </div>
            <div style={{ paddingBottom: 10, borderBottom: '1px solid var(--border-hairline)' }}>
              {fixedTrip.title}
            </div>
          </div>
        </>
      )}

      <div className="lp-form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
        <Input
          label="Your name"
          name="name"
          required
          autoComplete="name"
          placeholder="As it appears in your passport"
          error={errors.name}
        />
        <Input
          label="Email"
          name="email"
          type="email"
          required
          inputMode="email"
          autoComplete="email"
          placeholder="you@example.com"
          error={errors.email}
        />
      </div>

      <div className="lp-form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
        <Input label="Country" name="country" autoComplete="country-name" placeholder="Where you live" />
        <Input
          label="Contact number"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="+"
          maxLength={40}
          error={errors.phone}
        />
      </div>

      {!fixedTrip && tripOptions && <Select label="Trip" name="tripSlug" options={tripOptions} />}

      {variant === 'full' ? (
        <div className="lp-form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
          <Input
            label="Adults"
            name="adults"
            type="number"
            inputMode="numeric"
            min={ENQUIRY_LIMITS.adults.min}
            max={ENQUIRY_LIMITS.adults.max}
            step={1}
            placeholder="2"
            error={errors.adults}
          />
          <Input
            label="Children"
            name="children"
            type="number"
            inputMode="numeric"
            min={ENQUIRY_LIMITS.children.min}
            max={ENQUIRY_LIMITS.children.max}
            step={1}
            placeholder="0"
            error={errors.children}
          />
        </div>
      ) : (
        <>
          {open.length > 0 && (
            <Suspense fallback={null}>
              <DepartureFromQuery ids={open.map((departure) => departure.id)} onChoose={setChoice} />
            </Suspense>
          )}

          {open.length > 0 && (
            <div>
              <Select
                label="Departure"
                name="departureChoice"
                value={choice}
                onChange={(event) => setChoice(event.currentTarget.value)}
                options={[
                  { label: 'No departure selected', value: NO_DEPARTURE },
                  ...open.map((departure) => ({ label: departureLabel(departure), value: departure.id })),
                  { label: 'None of these dates — I would like my own', value: OWN_DATES },
                ]}
              />
              {chosen && (
                <>
                  <input type="hidden" name="departureId" value={chosen.id} />
                  <input
                    type="hidden"
                    name="preferredDates"
                    value={`${departureDates(chosen)}${chosen.guide ? `, guided by ${chosen.guide.name}` : ''} (registered departure)`}
                  />
                  <p style={{ marginTop: 10, fontSize: 'var(--text-label)', color: 'var(--text-muted)' }}>
                    You are registering for {departureDates(chosen)}
                    {chosen.guide ? `, guided by ${chosen.guide.name}` : ''}. A person in the office confirms your place.
                  </p>
                </>
              )}
            </div>
          )}

          <fieldset style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
            <legend
              style={{
                fontSize: 'var(--text-label)',
                fontWeight: 500,
                letterSpacing: 'var(--tracking-label)',
                textTransform: 'uppercase',
                color: 'var(--text-muted)',
                marginBottom: 12,
                padding: 0,
              }}
            >
              Travellers
            </legend>
            <div className="lp-chips">
              {PARTY.map((option) => (
                <label key={option.label} className="lp-chip">
                  <input
                    type="radio"
                    name="travellers"
                    value={option.label}
                    checked={party === option.label}
                    onChange={() => setParty(option.label)}
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </div>
            {size?.count && <input type="hidden" name="adults" value={size.count} />}
            {size && size.count === null && (
              <Input
                label="How many of you"
                name="adults"
                type="number"
                inputMode="numeric"
                min={5}
                max={ENQUIRY_LIMITS.adults.max}
                step={1}
                placeholder="6"
                error={errors.adults}
                style={{ marginTop: 20, maxWidth: 200 }}
              />
            )}
          </fieldset>

          {!chosen && (
            <Input
              label="Preferred dates"
              name="preferredDates"
              placeholder={choice === OWN_DATES ? 'The dates you have in mind' : 'A month, or a season'}
            />
          )}
        </>
      )}

      <Input
        label={variant === 'full' ? 'Your message' : 'What are you hoping for'}
        name="message"
        multiline
        placeholder="A festival, a long walk, some days of silence…"
        hint={`${words} of ${ENQUIRY_LIMITS.messageWords} words`}
        error={errors.message}
        onChange={(e) => setWords(countWords(e.currentTarget.value))}
      />

      {variant === 'full' && (
        <Checkbox label="I would like rest days written in" name="restDays" defaultChecked />
      )}

      {captchaSiteKey && (
        <Captcha
          siteKey={captchaSiteKey}
          resetKey={captchaReset}
          error={errors.captchaToken}
          onChange={(ready) => ready && setErrors(({ captchaToken: _, ...rest }) => rest)}
        />
      )}

      <div>
        <Button type="submit" disabled={pending}>
          {pending ? 'Sending' : variant === 'full' ? 'Send' : chosen ? 'Register for these dates' : 'Begin a conversation'}
        </Button>
      </div>
    </form>
  )
}

/** "4–15 October 2027 · US$ 5,200 · guided by Karma" — enough to tell two dates apart. */
function departureLabel(departure: Departure): string {
  return [
    departureDates(departure),
    departure.priceUsd > 0 ? usd(departure.priceUsd) : null,
    departure.guide ? `guided by ${departure.guide.name}` : null,
  ]
    .filter(Boolean)
    .join(' · ')
}

/**
 * Chooses the date a Register button sent the traveller here with.
 *
 * Its own component, inside `Suspense`, because reading the query is what
 * would otherwise turn this prerendered page into one rendered per request.
 * Here only this empty component waits for the browser; the form is in the
 * static HTML. It runs again when the query changes, so a second Register
 * button on the same page changes the choice.
 */
function DepartureFromQuery({ ids, onChoose }: { ids: string[]; onChoose: (id: string) => void }) {
  const wanted = useSearchParams().get('departure')
  const known = wanted !== null && ids.includes(wanted)
  useEffect(() => {
    if (known && wanted) onChoose(wanted)
  }, [known, wanted, onChoose])
  return null
}
