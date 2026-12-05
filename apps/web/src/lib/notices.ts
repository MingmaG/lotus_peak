'use client'

import { useCallback, useEffect, useState } from 'react'
import type { NoticeFrequency, NoticeSchedule } from '@/content/types'
import { CLOSED_NOTICES_KEY, CLOSED_UNTIL_KEY } from './notice-script'

/**
 * When and where an announcement or a banner shows.
 *
 * Decided in the browser, and that is the point of this module. Every page of
 * this site is prerendered, so the HTML a visitor receives may be an hour old —
 * older, if the push from the panel was lost. An offer that ends at noon must
 * stop at noon, not at the next rebuild, and one that starts at ten must start
 * on a page built at nine. The panel sends every notice that has not ended,
 * started or not, and this compares them against the visitor's clock.
 *
 * The first render — on the server and during hydration — uses the moment the
 * page was rendered instead of `Date.now()`, so the two agree and React has
 * nothing to complain about. The real clock takes over once mounted.
 */

/* ------------------------------------------------------------------ path */

function normalise(path: string): string {
  return path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path
}

/** `/trips/*` matches `/trips` and everything below it; anything else is exact. */
function matches(pattern: string, path: string): boolean {
  const p = normalise(pattern)
  if (p.endsWith('/*')) {
    const stem = p.slice(0, -2)
    return path === stem || path.startsWith(`${stem}/`) || stem === ''
  }
  return p === path
}

export function appliesTo(schedule: NoticeSchedule, pathname: string): boolean {
  const path = normalise(pathname)
  if (schedule.hideOn.some((pattern) => matches(pattern, path))) return false
  return schedule.showOn.length === 0 || schedule.showOn.some((pattern) => matches(pattern, path))
}

/* ------------------------------------------------------------------ time */

export function isRunning(schedule: NoticeSchedule, now: number): boolean {
  if (schedule.startsAt && Date.parse(schedule.startsAt) > now) return false
  if (schedule.endsAt && Date.parse(schedule.endsAt) <= now) return false
  return true
}

/** No wait is longer than a minute, so a laptop woken from sleep catches up. */
const MAX_WAIT_MS = 60_000

/**
 * The time, re-read at the next moment any of these notices starts or ends.
 *
 * Not a one-second ticker. It sleeps until the nearest boundary — or a minute,
 * whichever is sooner — and wakes on the tab becoming visible again, which is
 * when a visitor returning to a tab left open overnight would otherwise see
 * yesterday's offer.
 */
export function useNoticeClock(renderedAt: number, schedules: NoticeSchedule[]): number {
  const [now, setNow] = useState(renderedAt)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined

    const tick = () => {
      const t = Date.now()
      setNow(t)
      let next = t + MAX_WAIT_MS
      for (const s of schedules) {
        for (const iso of [s.startsAt, s.endsAt]) {
          const at = iso ? Date.parse(iso) : NaN
          if (at > t && at < next) next = at
        }
      }
      clearTimeout(timer)
      /* A beat past the boundary, so the comparison above lands on the far side. */
      timer = setTimeout(tick, next - t + 250)
    }

    const onVisible = () => document.visibilityState === 'visible' && tick()
    tick()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [schedules])

  return now
}

/* ------------------------------------------------------------- dismissal */

/**
 * What this visitor has seen or closed, as `{ id: version }`, and for how long.
 *
 * Browser storage, because it is a convenience for one visitor and nothing
 * else: lose it and they see a bar again, which is harmless. Keyed by version
 * so that editing a notice shows it again to people who closed the old words.
 * Every access is guarded — a private window or blocked storage throws, and a
 * notice that cannot remember being closed must still be closable.
 *
 * Where it is written is the notice's frequency, which the office chooses:
 *
 * - `once`    — localStorage, for good (until the notice is edited).
 * - `daily`   — localStorage, with an expiry at the visitor's next midnight
 *               in `lp-notices-until`.
 * - `session` — sessionStorage, which the browser clears when the visit ends.
 * - `always`  — nowhere. It is closed for this page and back on the next one.
 *
 * `HIDE_CLOSED_NOTICES` in `notice-script.ts` reads the same three, before
 * paint; the two must agree, or a bar flashes and vanishes.
 */
const KEY = CLOSED_NOTICES_KEY
const UNTIL = CLOSED_UNTIL_KEY

function parse(store: Storage | undefined, key: string): Record<string, string> {
  try {
    const raw = store?.getItem(key)
    const parsed: unknown = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {}
  } catch {
    return {}
  }
}

function local(): Storage | undefined {
  try {
    return window.localStorage
  } catch {
    return undefined
  }
}

function session(): Storage | undefined {
  try {
    return window.sessionStorage
  } catch {
    return undefined
  }
}

function write(store: Storage | undefined, key: string, value: Record<string, string>) {
  try {
    store?.setItem(key, JSON.stringify(value))
  } catch {
    /* Storage refused. It closes for this page view, which is what was asked. */
  }
}

function read(): Record<string, string> {
  const forever = parse(local(), KEY)
  const until = parse(local(), UNTIL)
  const now = Date.now()
  const out: Record<string, string> = {}
  for (const [id, version] of Object.entries(forever)) {
    if (!until[id] || Number(until[id]) > now) out[id] = version
  }
  return { ...out, ...parse(session(), KEY) }
}

/** The visitor's next midnight — "once a day" means once a calendar day for them. */
function nextMidnight(): number {
  const d = new Date()
  d.setHours(24, 0, 0, 0)
  return d.getTime()
}

export function rememberClosed(id: string, version: string, frequency: NoticeFrequency = 'once') {
  const forever = parse(local(), KEY)
  const until = parse(local(), UNTIL)
  const visit = parse(session(), KEY)
  delete forever[id]
  delete until[id]
  delete visit[id]
  if (frequency === 'once' || frequency === 'daily') forever[id] = version
  if (frequency === 'daily') until[id] = String(nextMidnight())
  if (frequency === 'session') visit[id] = version
  write(local(), KEY, forever)
  write(local(), UNTIL, until)
  write(session(), KEY, visit)
}

/**
 * The closed set, read once mounted and again on every page.
 *
 * `ready` is false until storage has been read. A pop-up waits for it: with a
 * delay of nothing, its timer would otherwise fire on the empty set the server
 * rendered with, and open something this visitor already closed.
 *
 * Re-read when the path changes, so a notice set to come back every time does
 * come back on the next page, while the memory of this page view's closings —
 * kept in state — lasts as long as the page does.
 */
export function useClosed(
  pathname?: string,
): [Record<string, string>, (id: string, version: string, frequency?: NoticeFrequency) => void, boolean] {
  const [state, setState] = useState<{ pathname?: string; closed: Record<string, string> | null }>({
    pathname,
    closed: null,
  })
  /* First read after mounting, not during the first render: the server
     rendered with nothing closed, and the first client render must match it. */
  useEffect(() => setState((current) => (current.closed === null ? { ...current, closed: read() } : current)), [])
  /* On a new page, read during the render that brings it. An effect would
     leave one render on the previous page's set, and a pop-up with no delay
     would open from it — the wrong one, out of turn. */
  let closed = state.closed
  if (state.pathname !== pathname && closed !== null) {
    closed = read()
    setState({ pathname, closed })
  }
  /* Stable, so a caller can put it in an effect's dependencies. */
  const markClosed = useCallback((id: string, version: string, frequency?: NoticeFrequency) => {
    rememberClosed(id, version, frequency)
    setState((current) => ({ ...current, closed: { ...(current.closed ?? {}), [id]: version } }))
  }, [])
  return [closed ?? {}, markClosed, closed !== null]
}

/* ------------------------------------------------------------------ delay */

/**
 * When this page view began, on `performance.now()`'s clock.
 *
 * Zero for the page the visitor arrived on — the moment the browser started
 * loading it — and the moment of the change for every page after, since a
 * click inside the site loads no new document.
 *
 * Counting from here rather than from when the effect runs is the fix for
 * pop-ups that opened "very late": the effect runs only once the page's
 * scripts have arrived and hydrated, which on the home page, under the film
 * and the large photographs, is seconds after the page appeared. A pop-up
 * set to open after two seconds now opens two seconds after the page began,
 * or at once if hydrating took longer than that.
 */
export function usePageStart(pathname: string): number {
  /* Set during render, not in an effect: a pop-up's timer is set in the same
     commit as the new path arrives, and an effect would hand it the previous
     page's start — which, long past, would open the pop-up at once. */
  const [page, setPage] = useState({ pathname, start: 0 })
  if (page.pathname !== pathname) {
    const next = { pathname, start: performance.now() }
    setPage(next)
    return next.start
  }
  return page.start
}

/** What is left of `delaySeconds` since the page began. Never negative. */
export function remainingDelay(delaySeconds: number, pageStart: number): number {
  return Math.max(0, delaySeconds * 1000 - (performance.now() - pageStart))
}
