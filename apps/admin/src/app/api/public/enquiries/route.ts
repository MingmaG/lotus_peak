import { NextResponse, type NextRequest } from 'next/server';
import { ENQUIRY_LIMITS, countWords, isPhoneNumber } from '@lotuspeak/api-contracts';
import { z } from 'zod';

import { db } from '@/lib/db';
import { captchaConfigured, env } from '@/lib/env';
import { enquiryReference } from '@/lib/reference';
import { ok, publicRoute } from '@/lib/api/public';
import { verifyCaptcha } from '@/server/services/captcha';
import { checkQuota } from '@/server/services/mailer';

export const dynamic = 'force-dynamic';

/**
 * The one thing the website writes.
 *
 * Unauthenticated by necessity — a visitor filling in a contact form has no
 * credential — which makes it the only endpoint in this application an
 * attacker can reach, and the whole of the defence is here:
 *
 * - **A honeypot field** that must arrive empty. It costs nothing and stops
 *   the overwhelming majority of form spam, which is scripts that fill in
 *   every input they find.
 * - **A rate limit per address**, from a setting rather than a constant,
 *   because the right number is different on the day a festival departure is
 *   announced and the office should not need a deploy to raise it.
 * - **Length caps on every field**, so a POST cannot put a megabyte of text
 *   into a row somebody then opens in a table, and the limits the form shows
 *   (`ENQUIRY_LIMITS`, shared with it through the contract).
 * - **Cloudflare Turnstile**, when the panel has its keys. This used to be
 *   left out on purpose — a puzzle between a traveller and the office is a
 *   poor trade for a spam row — and Turnstile is what changed that: most
 *   people pass it without being asked anything. It is checked here, not on
 *   the website, because this endpoint can be reached without the website.
 */

const schema = z.object({
  name: z.string().trim().min(1, 'Please tell us your name.').max(120),
  email: z.string().trim().email('That does not look like an email address.').max(200),
  country: z.string().trim().max(80).optional(),
  tripSlug: z.string().trim().max(120).optional(),
  /* A cuid, from a Register button. Checked against the row below. */
  departureId: z.string().trim().max(40).optional(),
  travellers: z.string().trim().max(80).optional(),
  phone: z
    .string()
    .trim()
    .max(40)
    .refine((value) => value === '' || isPhoneNumber(value), 'Please check the telephone number.')
    .optional(),
  adults: z
    .number()
    .int()
    .min(ENQUIRY_LIMITS.adults.min)
    .max(ENQUIRY_LIMITS.adults.max, `Up to ${ENQUIRY_LIMITS.adults.max} adults.`)
    .optional(),
  children: z
    .number()
    .int()
    .min(ENQUIRY_LIMITS.children.min)
    .max(ENQUIRY_LIMITS.children.max, `Up to ${ENQUIRY_LIMITS.children.max} children.`)
    .optional(),
  preferredDates: z.string().trim().max(120).optional(),
  message: z
    .string()
    .trim()
    .max(5_000)
    .refine(
      (value) => countWords(value) <= ENQUIRY_LIMITS.messageWords,
      `Please keep the message to ${ENQUIRY_LIMITS.messageWords} words.`,
    )
    .optional(),
  restDays: z.boolean().optional(),
  source: z.enum(['contact', 'trip-detail', 'drawer', 'newsletter']),
  honeypot: z.string().max(200).optional(),
  /* Turnstile's tokens run to about two thousand characters. */
  captchaToken: z.string().max(4_096).optional(),
  pagePath: z.string().trim().max(300).optional(),
  utm: z.record(z.string().max(200)).optional(),
});

const SOURCE = {
  contact: 'CONTACT',
  'trip-detail': 'TRIP_DETAIL',
  drawer: 'DRAWER',
  newsletter: 'NEWSLETTER',
} as const;

export const POST = publicRoute(
  '/api/public/enquiries',
  async (request: NextRequest) => {
    const parsed = schema.safeParse(await request.json().catch(() => ({})));

    if (!parsed.success) {
      const fields: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const path = issue.path.join('.') || '_';
        if (!fields[path]) fields[path] = issue.message;
      }
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_FAILED',
            message: 'Some fields need attention.',
            details: fields,
          },
        },
        { status: 422 },
      );
    }

    const input = parsed.data;

    /**
     * A filled honeypot answers 200 with a plausible reference.
     *
     * Not 400. A bot that is told it failed retries with the field left
     * blank; a bot that is told it succeeded moves on. The reference is
     * generated and thrown away, and nothing is written.
     */
    if (input.honeypot && input.honeypot.trim().length > 0) {
      /* No allowance with it, so a caller that does send mail on this answer
         sends none for a submission nothing was written for. */
      return ok({
        id: 'discarded',
        reference: enquiryReference(),
        mail: { cap: env.mail.dailyCap, remaining: 0 },
      });
    }

    const ip =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
      request.headers.get('x-real-ip') ??
      null;

    /**
     * The check, before anything is counted or written.
     *
     * After the honeypot, so a bot that gave itself away is still told it
     * succeeded rather than handed a reason to try harder. The messages are
     * the traveller's to read — the website shows a refusal in its own words.
     */
    if (captchaConfigured()) {
      if (!input.captchaToken) {
        return refuse('CAPTCHA_REQUIRED', 'Please complete the check above the button, then send again.');
      }
      const verdict = await verifyCaptcha(input.captchaToken, ip);
      if (verdict === 'failed') {
        return refuse('CAPTCHA_FAILED', 'The check did not go through. Please try it once more, then send again.');
      }
    }

    if (ip && (await overLimit(ip))) {
      return NextResponse.json(
        {
          error: {
            code: 'RATE_LIMITED',
            message:
              'That is several enquiries in a short time. Give us a little while to read the first one.',
          },
        },
        { status: 429 },
      );
    }

    /**
     * A registration for a date is refused once that date cannot be had.
     *
     * The website hides the button as soon as the visitor's clock passes the
     * start, and the office closing a departure reaches the site within a
     * second — but a page left open overnight, or a form posted by something
     * that is not the website, would still arrive. Refused rather than quietly
     * recorded without its date, because a traveller told "registered" for a
     * departure that has gone is a traveller who books flights for it.
     *
     * After the rate limit, so this cannot be used to probe which ids exist.
     */
    const departure = input.departureId
      ? await db.departure.findUnique({
          where: { id: input.departureId },
          include: { trip: { select: { id: true, slug: true, deletedAt: true } } },
        })
      : null;

    if (input.departureId) {
      if (!departure || !departure.isPublished || departure.trip.deletedAt) {
        return refuse(
          'DEPARTURE_CLOSED',
          'Registration for that date has closed. Tell us when you would like to travel and we will find another.',
        );
      }
      if (input.tripSlug && input.tripSlug !== departure.trip.slug) {
        return refuse(
          'DEPARTURE_MISMATCH',
          'That date belongs to a different journey. Please choose the journey again, then send.',
        );
      }
      if (departure.startDate <= new Date()) {
        return refuse(
          'DEPARTURE_LEFT',
          'That departure has already left. Write to us about another date and we will find one.',
        );
      }
      if (
        departure.status === 'CLOSED' ||
        departure.status === 'CANCELLED' ||
        departure.placesLeft === 0
      ) {
        return refuse(
          'DEPARTURE_CLOSED',
          'Registration for that date has closed. Tell us when you would like to travel and we will find another.',
        );
      }
    }

    const trip = input.tripSlug
      ? await db.trip.findFirst({
          where: { slug: input.tripSlug, deletedAt: null },
          select: { id: true, title: true },
        })
      : null;

    const enquiry = await db.enquiry.create({
      data: {
        reference: enquiryReference(),
        name: input.name,
        email: input.email.toLowerCase(),
        phone: input.phone ?? null,
        country: input.country ?? null,
        tripId: trip?.id ?? departure?.trip.id ?? null,
        departureId: departure?.id ?? null,
        travellers: input.travellers ?? null,
        adults: input.adults ?? null,
        children: input.children ?? null,
        /* The website writes the dates out for a registration; this is for
           a caller that sent the id alone, so "When" is never empty on one. */
        preferredDates:
          input.preferredDates ??
          (departure
            ? `${departure.startDate.toISOString().slice(0, 10)} to ${departure.endDate.toISOString().slice(0, 10)}`
            : null),
        message: input.message ?? null,
        restDays: input.restDays ?? false,
        source: SOURCE[input.source],
        pagePath: input.pagePath ?? null,
        utmSource: input.utm?.utm_source ?? null,
        utmMedium: input.utm?.utm_medium ?? null,
        utmCampaign: input.utm?.utm_campaign ?? null,
        ipAddress: ip,
        userAgent: request.headers.get('user-agent')?.slice(0, 500) ?? null,
      },
    });

    /**
     * The row is written; the mail is the website's to send.
     *
     * It used to be sent from here, in the background, and that was the
     * failure this endpoint could not survive: a panel that is down, migrating
     * or half-deployed took the enquiry's mail down with it, so the office
     * learned about a traveller only when somebody next opened the panel. The
     * website now renders and hands over both messages and reports them back
     * to `/api/public/emails`, which is the one arrangement where an
     * unreachable panel still costs a row on a screen rather than a customer.
     *
     * What this answer adds is the one thing the website cannot work out for
     * itself: how much of today's provider allowance is left, counted out of
     * the table the messages are recorded in.
     */
    const quota = await checkQuota().catch(() => null);

    return ok({
      id: enquiry.id,
      reference: enquiry.reference,
      /* A count that could not be taken is not a cap of nought — that would
         silence the mail for an enquiry we have just accepted. */
      mail: quota
        ? { cap: quota.cap, remaining: quota.remaining }
        : { cap: env.mail.dailyCap, remaining: env.mail.dailyCap },
    });
  },
);

/** A 422 the website passes to the traveller in these words. */
function refuse(code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status: 422 });
}

/**
 * Too many from one address in the last hour.
 *
 * Counted out of the `enquiries` table rather than held in memory, because the
 * admin panel may run as more than one process and an in-memory counter would
 * then allow the limit once per process. It costs one indexed count per
 * submission, which for a form that receives a handful a week is free.
 */
async function overLimit(ip: string): Promise<boolean> {
  const setting = await db.setting.findUnique({
    where: { group_key: { group: 'enquiries', key: 'maxPerHourPerIp' } },
  });
  const max = typeof setting?.value === 'number' ? setting.value : 5;
  if (max <= 0) return false;

  const recent = await db.enquiry.count({
    where: { ipAddress: ip, createdAt: { gte: new Date(Date.now() - 3_600_000) } },
  });
  return recent >= max;
}
