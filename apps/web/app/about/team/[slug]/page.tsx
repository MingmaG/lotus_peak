import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CREDENTIAL_KINDS } from '@lotuspeak/api-contracts'
import { ORGANIZATION_ID } from '@lotuspeak/seo'
import { Eyebrow } from '@/design-system'
import { Prose } from '@/components/site/Prose'
import { getContent } from '@/content'
import type { Credential, PersonProfile } from '@/content/types'
import { siteUrl } from '@/lib/env'
import { entityMetadata } from '@/lib/seo'
import { Reveal } from '@/motion'
import { firstName } from '@/sections/about/Team'
import { DepartureGrid } from '@/sections/shared/DepartureGrid'
import { Section } from '@/sections/shared/Section'
import { TripGallery } from '@/sections/trip/TripGallery'
import { JsonLd } from '@/seo/JsonLd'
import { graphForPage } from '@/seo/graph'

/**
 * One person's page: the founder, a guide, somebody in the office.
 *
 * Everything below the bio is optional, and an empty part prints nothing — not
 * its heading, not a rule. A guide with a licence and no awards has a
 * "Licences" heading and no "Awards" one; a guide with no photographs has no
 * gallery. The page should never describe what is missing.
 */
export const revalidate = 3600

export async function generateStaticParams() {
  const people = await getContent().people.list()
  return people.filter((person) => person.href).map((person) => ({ slug: person.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const person = await getContent().people.bySlug((await params).slug)
  if (!person || !person.href) return { title: 'Not found' }
  /* Their page's SEO tab, through the same resolver as every other page.
     What it leaves empty is "Name, role", the card's sentence, the portrait. */
  return entityMetadata({
    path: person.href,
    title: `${person.name}, ${person.role}`,
    description: person.summary ?? person.role,
    image: person.photo,
    seo: person.seo,
    type: 'profile',
  })
}

export default async function PersonPage({ params }: { params: Promise<{ slug: string }> }) {
  const content = getContent()
  const person = await content.people.bySlug((await params).slug)
  if (!person || !person.href) notFound()

  /* The dates they lead. Read from the departures the site already has, so a
     guide's page and the Upcoming trips page can never disagree. */
  const departures = (await content.departures.upcoming()).filter(
    (departure) => departure.guide?.href === person.href,
  )

  const facts = factsFor(person)
  const first = firstName(person.name)

  return (
    <main>
      <JsonLd
        graph={await graphForPage({
          path: person.href,
          title: person.seo.title?.trim() || `${person.name}, ${person.role}`,
          description: person.seo.description?.trim() || person.summary || person.role,
          crumbs: [
            { name: 'About', path: '/about' },
            { name: person.name, path: person.href },
          ],
          /* What the office pasted on the SEO tab goes beside, not instead. */
          extra: [personNode(person)].concat(
            Array.isArray(person.seo.schemaJson) ? person.seo.schemaJson : [person.seo.schemaJson],
          ),
        })}
      />

      <section style={{ padding: 'var(--space-8) var(--gutter) 0', maxWidth: 'var(--container)', margin: '0 auto' }}>
        <Reveal>
          <Eyebrow number="About">
            <Link href="/about#team" style={{ color: 'inherit' }}>
              Our team
            </Link>
          </Eyebrow>
        </Reveal>

        <div
          className="lp-two-col"
          style={{
            display: 'grid',
            gridTemplateColumns: '2fr 3fr',
            gap: 'var(--space-9)',
            alignItems: 'start',
            marginTop: 'var(--space-7)',
          }}
        >
          <Reveal y={40}>
            <div className="lp-team-photo" style={{ aspectRatio: '4/5' }}>
              {person.portrait && (
                <Image
                  src={person.portrait.src}
                  alt={person.portrait.alt ?? ''}
                  fill
                  priority
                  sizes="(max-width: 900px) 100vw, 40vw"
                  style={{
                    objectFit: 'cover',
                    objectPosition: `${person.portrait.focal[0] * 100}% ${person.portrait.focal[1] * 100}%`,
                  }}
                />
              )}
            </div>
          </Reveal>

          <div>
            <Reveal delay={200}>
              <h1 style={{ fontSize: 'var(--text-h1)', maxWidth: '16ch' }}>{person.name}</h1>
              <p style={{ marginTop: 12, fontSize: 'var(--text-small)', color: 'var(--gold)' }}>{person.role}</p>
              {person.summary && (
                <p
                  style={{
                    marginTop: 'var(--space-6)',
                    fontSize: 'var(--text-lead)',
                    lineHeight: 'var(--leading-lead)',
                    maxWidth: 'var(--measure)',
                  }}
                >
                  {person.summary}
                </p>
              )}
            </Reveal>
            <Reveal delay={400}>
              <Prose
                html={person.bio}
                style={{ marginTop: 'var(--space-6)', color: 'var(--text-muted)', maxWidth: 'var(--measure)' }}
              />
              {facts.length > 0 && (
                <dl className="lp-person-facts">
                  {facts.map(([term, value]) => (
                    <div key={term} style={{ display: 'contents' }}>
                      <dt>{term}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </Reveal>
          </div>
        </div>
      </section>

      {person.gallery.length > 0 && (
        <Section eyebrow="Gallery" title={`With ${first}`}>
          <div style={{ marginTop: 'var(--space-8)' }}>
            <TripGallery photos={person.gallery} title={person.name} />
          </div>
        </Section>
      )}

      {person.credentials.length > 0 && (
        <Section eyebrow="Credentials" title="Licences, certificates and awards">
          <div style={{ display: 'grid', gap: 'var(--space-8)', marginTop: 'var(--space-7)' }}>
            {CREDENTIAL_KINDS.map((kind) => {
              const items = person.credentials.filter((credential) => credential.kind === kind.key)
              if (items.length === 0) return null
              return (
                <Reveal key={kind.key}>
                  <h3 style={{ fontSize: 'var(--text-h3)' }}>{kind.label}</h3>
                  <ul className="lp-credentials">
                    {items.map((credential) => (
                      <CredentialItem key={credential.id} credential={credential} />
                    ))}
                  </ul>
                </Reveal>
              )
            })}
          </div>
        </Section>
      )}

      {departures.length > 0 && (
        <Section eyebrow="Travel with them" title={`Journeys ${first} leads`}>
          <div style={{ marginTop: 'var(--space-8)' }}>
            <DepartureGrid
              items={departures.map((d) => ({ departure: d, trip: d.trip, image: d.image ?? d.trip.image }))}
              renderedAt={Date.now()}
              showTrip
              label={`Journeys ${first} leads`}
            />
          </div>
        </Section>
      )}
    </main>
  )
}

/** The short facts beside the bio. Only those the office filled in. */
function factsFor(person: PersonProfile): [string, string][] {
  const facts: [string, string][] = []
  if (person.hometown) facts.push(['From', person.hometown])
  if (person.since) facts.push([person.group === 'GUIDE' ? 'Guiding since' : 'With us since', String(person.since)])
  if (person.languages.length > 0) facts.push(['Languages', person.languages.join(', ')])
  if (person.specialities.length > 0) facts.push(['Ask about', person.specialities.join(', ')])
  return facts
}

function CredentialItem({ credential }: { credential: Credential }) {
  const detail = [credential.issuer, credential.year].filter(Boolean).join(', ')
  return (
    <li className="lp-credential" style={credential.image ? undefined : { gridTemplateColumns: '1fr' }}>
      {credential.image && (
        <a
          href={credential.image.src}
          target="_blank"
          rel="noopener"
          className="lp-team-photo"
          style={{ width: 72, aspectRatio: '3/4' }}
          aria-label={`View ${credential.title}`}
        >
          <Image
            src={credential.image.src}
            alt=""
            fill
            sizes="72px"
            style={{ objectFit: 'cover' }}
          />
        </a>
      )}
      <div>
        <p style={{ fontWeight: 'var(--weight-semibold)', color: 'var(--ink)' }}>{credential.title}</p>
        {detail && (
          <p style={{ marginTop: 4, fontSize: 'var(--text-small)', color: 'var(--text-muted)' }}>{detail}</p>
        )}
        {credential.note && (
          <p style={{ marginTop: 4, fontSize: 'var(--text-small)', color: 'var(--text-muted)' }}>{credential.note}</p>
        )}
      </div>
    </li>
  )
}

/** A schema.org `Person`, so a search for a guide by name finds their page. */
function personNode(person: PersonProfile) {
  const url = `${siteUrl()}${person.href}`
  return {
    '@type': 'Person',
    '@id': `${url}#person`,
    name: person.name,
    jobTitle: person.role,
    url,
    image: person.portrait?.src,
    description: person.summary ?? undefined,
    knowsLanguage: person.languages.length > 0 ? person.languages : undefined,
    worksFor: { '@id': ORGANIZATION_ID(siteUrl()) },
    hasCredential:
      person.credentials.filter((c) => c.kind !== 'AWARD').length > 0
        ? person.credentials
            .filter((c) => c.kind !== 'AWARD')
            .map((c) => ({ '@type': 'EducationalOccupationalCredential', name: c.title }))
        : undefined,
    award: person.credentials.some((c) => c.kind === 'AWARD')
      ? person.credentials.filter((c) => c.kind === 'AWARD').map((c) => c.title)
      : undefined,
  }
}
