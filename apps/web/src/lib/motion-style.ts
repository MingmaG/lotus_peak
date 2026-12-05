import type { Motion } from '@/content/types'

/**
 * The office's pace for the site, as CSS, for a `<style>` in `<head>`.
 *
 * Inside `prefers-reduced-motion: no-preference`, so it can never undo the
 * tokens' own reduced-motion block, which sets every duration to nothing: an
 * inline style on `<html>` would outrank that media query and bring the
 * movement back for exactly the visitors who asked for none.
 *
 * In `<head>`, server-rendered, so the first paint already has the pace —
 * and the page stays prerendered, since it is only the site settings every
 * page already reads.
 *
 * `:root:root` so it outranks the tokens' `:root` whichever stylesheet the
 * browser reads last; Next does not promise where in `<head>` its own go.
 *
 * The numbers are clamped again here: they arrive over HTTP, and they are
 * written into a stylesheet.
 */
export function motionStyle(motion: Motion): string {
  const clamp = (n: number, min: number, max: number) => (Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min)
  const reveal = clamp(motion.revealSeconds, 0.2, 4)
  const stagger = clamp(motion.staggerPercent, 0, 100) / 100
  const glide = clamp(motion.glideSeconds, 0.5, 5)
  return `@media (prefers-reduced-motion:no-preference){:root:root{--dur-reveal:${reveal}s;--reveal-stagger:${stagger};--dur-glide:${glide}s}}`
}
