import Image from 'next/image'
import Link from 'next/link'
import { personGroupHeading, PERSON_GROUPS } from '@lotuspeak/api-contracts'
import { Divider } from '@/design-system'
import type { Person } from '@/content/types'
import { Reveal } from '@/motion'
import { Prose } from '@/components/site/Prose'

const focal = (person: Person) =>
  person.portrait ? `${person.portrait.focal[0] * 100}% ${person.portrait.focal[1] * 100}%` : '50% 30%'

/**
 * The team, in the company's order: the founder, whoever runs it with them,
 * the guides, the office.
 *
 * A group with nobody in it prints nothing — not its heading, not a divider —
 * so a company of one founder and four guides reads as exactly that. Each
 * person links to their own page; somebody kept off the About page is not
 * here at all.
 */
export function Team({ people }: { people: Person[] }) {
  const onPage = people.filter((person) => person.onAbout && person.href)
  if (onPage.length === 0) return null

  const groups = PERSON_GROUPS.map((group) => ({
    key: group.key,
    people: onPage.filter((person) => person.group === group.key),
  })).filter((group) => group.people.length > 0)

  return (
    <div style={{ display: 'grid', gap: 'var(--space-9)', marginTop: 'var(--space-8)' }}>
      {groups.map((group) => (
        <div key={group.key}>
          <Reveal>
            <Divider variant="gold" />
            <h3
              style={{
                marginTop: 20,
                fontSize: 'var(--text-label)',
                fontWeight: 500,
                letterSpacing: 'var(--tracking-label)',
                textTransform: 'uppercase',
                color: 'var(--text-muted)',
              }}
            >
              {personGroupHeading(group.key, group.people.length)}
            </h3>
          </Reveal>

          {group.key === 'FOUNDER' ? (
            <div style={{ display: 'grid', gap: 'var(--space-8)', marginTop: 'var(--space-6)' }}>
              {group.people.map((person) => (
                <Founder key={person.id} person={person} />
              ))}
            </div>
          ) : (
            <div className={group.key === 'TEAM' ? 'lp-team-grid lp-team-grid--small' : 'lp-team-grid'}>
              {group.people.map((person, i) => (
                <Reveal key={person.id} delay={i * 140}>
                  <PersonCard person={person} />
                </Reveal>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

/** The founder: a large portrait beside their words, the way the page opens. */
function Founder({ person }: { person: Person }) {
  return (
    <Reveal
      y={40}
      className="lp-two-col"
      style={{
        display: 'grid',
        gridTemplateColumns: '2fr 3fr',
        gap: 'var(--space-8)',
        alignItems: 'center',
      }}
    >
      <Link href={person.href!} className="lp-team-photo" aria-hidden tabIndex={-1} style={{ aspectRatio: '4/5' }}>
        {person.photo && (
          <Image
            src={person.photo}
            alt=""
            fill
            sizes="(max-width: 900px) 100vw, 40vw"
            style={{ objectFit: 'cover', objectPosition: focal(person) }}
          />
        )}
      </Link>
      <div>
        <h4 style={{ fontSize: 'var(--text-h2)', maxWidth: '16ch' }}>
          <Link href={person.href!} className="lp-team-name">
            {person.name}
          </Link>
        </h4>
        <p style={{ marginTop: 8, fontSize: 'var(--text-small)', color: 'var(--gold)' }}>{person.role}</p>
        {person.summary ? (
          <p
            style={{
              marginTop: 20,
              fontSize: 'var(--text-lead)',
              lineHeight: 'var(--leading-lead)',
              maxWidth: 'var(--measure)',
            }}
          >
            {person.summary}
          </p>
        ) : (
          <Prose
            html={person.bio}
            compact
            style={{ marginTop: 20, color: 'var(--text-muted)', maxWidth: 'var(--measure)' }}
          />
        )}
        <p style={{ marginTop: 24 }}>
          <Link href={person.href!} className="lp-team-more">
            More about {firstName(person.name)}
          </Link>
        </p>
      </div>
    </Reveal>
  )
}

/** Everybody else: a portrait, a name, a role and a sentence, all one link. */
function PersonCard({ person }: { person: Person }) {
  return (
    <Link href={person.href!} className="lp-team-card">
      <span className="lp-team-photo" style={{ aspectRatio: '4/5' }}>
        {person.photo && (
          <Image
            src={person.photo}
            alt=""
            fill
            sizes="(max-width: 700px) 50vw, 25vw"
            style={{ objectFit: 'cover', objectPosition: focal(person) }}
          />
        )}
      </span>
      <span className="lp-team-card-name">{person.name}</span>
      <span style={{ display: 'block', marginTop: 4, fontSize: 'var(--text-small)', color: 'var(--gold)' }}>
        {person.role}
      </span>
      {person.summary && (
        <span
          style={{ display: 'block', marginTop: 10, fontSize: 'var(--text-small)', color: 'var(--text-muted)' }}
        >
          {person.summary}
        </span>
      )}
    </Link>
  )
}

export const firstName = (name: string) => name.split(' ')[0] ?? name
