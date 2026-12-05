/**
 * Scrolling down a page to a section, as a reader would, rather than landing
 * on it.
 *
 * Used where a visitor asked for a part of a journey's page — its dates, its
 * enquiry form — from somewhere else. Arriving at the top and moving down past
 * the photographs and the itinerary says where they are; dropping them in the
 * middle of a form does not.
 *
 * The pace is the office's, from Settings → Motion, read from `--dur-glide`
 * and `--delay-glide`; under reduced motion both are 0s and this is a jump.
 */

/** Seconds, as a CSS custom property says them, in ms. */
export function cssMs(name: string): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  const n = parseFloat(raw)
  if (!Number.isFinite(n)) return 0
  return raw.endsWith('ms') ? n : n * 1000
}

/** Slow out, slow in — the same curve as `--ease-inhale`, near enough to read as one. */
const ease = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2

/** Where the section should come to rest: its top, less its own `scroll-margin-top`. */
function targetOf(el: Element, offset?: number): number {
  const margin = offset ?? (parseFloat(getComputedStyle(el).scrollMarginTop) || 0)
  const max = document.documentElement.scrollHeight - window.innerHeight
  return Math.max(0, Math.min(max, el.getBoundingClientRect().top + window.scrollY - margin))
}

/**
 * Glides from where the page is to `el`.
 *
 * The target is measured again on every frame: photographs above it are
 * still loading on a page that has just arrived, and a target measured once
 * would be where the section was, not where it is. Any wheel, touch or key
 * hands the page back to the visitor at once.
 */
export function glideTo(el: Element, { offset, onDone }: { offset?: number; onDone?: () => void } = {}) {
  const duration = cssMs('--dur-glide')
  const jump = (top: number) => window.scrollTo({ top, behavior: 'instant' as ScrollBehavior })
  if (duration <= 0) {
    jump(targetOf(el, offset))
    onDone?.()
    return
  }

  const from = window.scrollY
  const start = performance.now()
  let frame = 0
  const stop = () => {
    cancelAnimationFrame(frame)
    for (const type of ['wheel', 'touchstart', 'keydown'] as const) window.removeEventListener(type, stop)
  }
  for (const type of ['wheel', 'touchstart', 'keydown'] as const) window.addEventListener(type, stop, { passive: true })

  const step = (now: number) => {
    const t = Math.min(1, (now - start) / duration)
    jump(from + (targetOf(el, offset) - from) * ease(t))
    if (t < 1) frame = requestAnimationFrame(step)
    else {
      stop()
      onDone?.()
    }
  }
  frame = requestAnimationFrame(step)
}

/**
 * After arriving on a new page: wait for the section to exist, give the
 * visitor `--delay-glide` to see where they are, then glide.
 *
 * `href` is the page the visitor was sent to. The wait ends when the address
 * bar shows it — the router has committed, and has done its own scroll to
 * the top — and the section is in the document. Six seconds without that (a
 * slow connection fetching the page) and it gives up: the page is somewhere else, and nothing should move.
 */
export function glideOnArrival(href: string, id: string) {
  const url = new URL(href, window.location.href)
  const began = performance.now()
  const wait = () => {
    const el = document.getElementById(id)
    const arrived = window.location.pathname === url.pathname && window.location.search === url.search
    if (arrived && el) {
      setTimeout(
        () =>
          glideTo(el, {
            /* The hash goes in once the section is reached, without a jump, so
               a reload or a shared link still lands on it. */
            onDone: () => window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}#${id}`),
          }),
        cssMs('--delay-glide'),
      )
      return
    }
    if (performance.now() - began < 6000) requestAnimationFrame(wait)
  }
  requestAnimationFrame(wait)
}

/** The sections of a journey's page that a link from elsewhere glides to. */
export const GLIDE_TARGETS = new Set(['enquiry', 'departures'])

/**
 * One listener for the whole site, in the capture phase so it runs before
 * Next's `Link` — which then sees the click already handled and stays out of
 * it. Only a plain left click on a link within the site to one of
 * `GLIDE_TARGETS` is taken; a new tab, a modified click or anything else is
 * left to the browser.
 *
 * `navigate` is the router's `push`. It goes to the address without the
 * section, so the router scrolls to the top rather than to the section, and
 * `glideOnArrival` takes it from there. On the same page there is no
 * navigation to wait for unless the query changes (a different departure
 * chosen), and the glide starts from where the visitor is.
 */
export function interceptGlideLinks(
  navigate: (href: string, options: { scroll: boolean }) => void,
  /** Told the page the visitor is being taken to, before the glide starts. */
  onGlide?: (pathname: string) => void,
) {
  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const a = (event.target as Element | null)?.closest?.('a[href]')
    if (!(a instanceof HTMLAnchorElement) || (a.target && a.target !== '_self') || a.hasAttribute('download')) return
    const url = new URL(a.href, window.location.href)
    const id = url.hash.slice(1)
    if (url.origin !== window.location.origin || !GLIDE_TARGETS.has(id)) return

    event.preventDefault()
    onGlide?.(url.pathname)
    const href = `${url.pathname}${url.search}`
    const samePage = url.pathname === window.location.pathname
    if (samePage && url.search === window.location.search) {
      const el = document.getElementById(id)
      if (el) glideTo(el, { onDone: () => window.history.replaceState(window.history.state, '', `${href}#${id}`) })
      return
    }
    navigate(href, { scroll: !samePage })
    glideOnArrival(href, id)
  }
  document.addEventListener('click', onClick, true)
  return () => document.removeEventListener('click', onClick, true)
}
