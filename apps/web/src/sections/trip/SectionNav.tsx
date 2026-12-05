'use client'

import { useEffect, useRef, useState } from 'react'
import { subscribe } from '@/motion'
import { glideTo } from '@/lib/glide'

export const SECTIONS: [id: string, label: string][] = [
  ['overview', 'Overview'],
  ['highlights', 'Highlights'],
  ['enquiry', 'Enquiry'],
  ['itinerary', 'Itinerary'],
  ['included', 'Included'],
  ['gallery', 'Photographs'],
  ['essential', 'Essential info'],
  ['reflections', 'Reflections'],
]

/**
 * Sticky sub-nav with scroll-spy.
 *
 * `top` and the jump offset both come from --nav-h, which NavBar measures, so
 * the two never drift apart as the nav changes height (audit B8). The spy rides
 * the shared scroll broker rather than adding a listener of its own (B10).
 */
export function SectionNav({ hide = [], title }: { hide?: string[]; title?: string }) {
  /* A band the office switched off has no anchor, and a tab that scrolls
     nowhere is worse than no tab. */
  const sections = SECTIONS.filter(([id]) => !hide.includes(id))
  const [active, setActive] = useState(sections[0]![0])
  const railRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLElement>(null)

  /* The bar's height, for everything that has to land below it — a jump from
     this bar, a glide from a Register button, `scroll-margin-top` on the
     sections. Measured, because the journey's name row makes it taller than
     the 56px it used to be, and a long name or a phone's font size changes it. */
  useEffect(() => {
    const el = barRef.current
    if (!el) return
    const root = document.documentElement
    const write = () => root.style.setProperty('--trip-bar-h', `${Math.round(el.getBoundingClientRect().height)}px`)
    write()
    const ro = new ResizeObserver(write)
    ro.observe(el)
    return () => {
      ro.disconnect()
      root.style.removeProperty('--trip-bar-h')
    }
  }, [])

  useEffect(() => {
    // A hash arriving in the URL wins until the reader scrolls.
    const hash = window.location.hash.slice(1)
    if (hash && sections.some(([id]) => id === hash)) setActive(hash)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on arrival
  }, [])

  useEffect(() => {
    const el = document.getElementById('trip-section-nav')
    if (!el) return
    return subscribe(
      el,
      () => {
        let current = sections[0]![0]
        for (const [id] of sections) {
          const node = document.getElementById(id)
          if (node && node.getBoundingClientRect().top < 220) current = id
        }
        return current
      },
      (_node, id: string) => setActive(id),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `hide` is fixed for the page's life
  }, [])

  /* Below 900px the rail is one line that scrolls sideways (see globals.css),
     so the section being read can be off to the left of it. Nothing moves on a
     wide screen, where the whole rail is already visible. */
  useEffect(() => {
    const rail = railRef.current
    if (!rail || rail.scrollWidth <= rail.clientWidth) return
    const current = rail.querySelector(`[data-section="${active}"]`)
    current?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [active])

  const jump = (id: string) => {
    const node = document.getElementById(id)
    if (!node) return
    const navH = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--nav-h'), 10) || 88
    const barH = barRef.current?.getBoundingClientRect().height ?? 56
    /* The same glide, at the same pace, as a Register button arriving here. */
    glideTo(node, { offset: navH + barH })
    node.setAttribute('tabindex', '-1')
    node.focus({ preventScroll: true })
  }

  return (
    <nav
      ref={barRef}
      id="trip-section-nav"
      aria-label="Sections"
      style={{
        position: 'sticky',
        top: 'calc(var(--nav-h) - 1px)',
        zIndex: 40,
        background: 'var(--surface-page)',
        borderBottom: '1px solid var(--border-hairline)',
        padding: '0 var(--gutter)',
      }}
    >
      {/* Which journey this is, once the title at the top has scrolled away.
          One line whatever its length: a long name ends in an ellipsis, and
          the whole of it is the tooltip. Not a heading — the page has its h1. */}
      {title && (
        <p className="lp-trip-bar-title" title={title}>
          {title}
        </p>
      )}
      <div
        ref={railRef}
        className="lp-section-nav"
        style={{
          maxWidth: 'var(--container)',
          margin: '0 auto',
          display: 'flex',
          gap: 40,
          justifyContent: 'center',
          flexWrap: 'wrap',
        }}
      >
        {sections.map(([id, label]) => {
          const on = active === id
          return (
            <button
              key={id}
              type="button"
              data-section={id}
              aria-current={on ? 'true' : undefined}
              onClick={() => jump(id)}
              style={{
                background: 'none',
                border: 0,
                borderBottom: `1px solid ${on ? 'var(--saffron)' : 'transparent'}`,
                marginBottom: -1,
                padding: '18px 0',
                fontFamily: 'inherit',
                fontSize: 'var(--text-label)',
                fontWeight: 500,
                letterSpacing: 'var(--tracking-nav)',
                textTransform: 'uppercase',
                color: on ? 'var(--ink)' : 'var(--text-muted)',
                cursor: 'pointer',
                transition:
                  'color var(--dur-quick) var(--ease-breath),border-color var(--dur-quick) var(--ease-breath)',
              }}
            >
              {label}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
