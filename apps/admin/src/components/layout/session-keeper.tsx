'use client';

import * as React from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { refreshSession, SIGNED_OUT_EVENT } from '@/lib/api-client';

/**
 * Keeps the session alive while the panel is open, and catches the moment it
 * cannot be.
 *
 * The access token lasts fifteen minutes (`AUTH_ACCESS_TTL_MINUTES`). Every
 * request already renews it on a 401 (`lib/api-client.ts`); this renews it
 * ahead of time as well, so that following a link to another screen after a
 * long edit is not a detour through the login page either. Five minutes is
 * well inside any lifetime the office is likely to configure, and costs one
 * small request.
 *
 * When renewal is refused — the session was revoked, or its thirty days are up
 * — the dialog says so *without leaving the page*: a reload is what used to
 * lose a half-written itinerary. Signing in happens in a second tab; the
 * cookie it sets is this tab's too, and "Try again" picks it up.
 */
const KEEP_ALIVE_MS = 5 * 60_000;

export function SessionKeeper() {
  const [signedOut, setSignedOut] = React.useState(false);
  const [checking, setChecking] = React.useState(false);
  const last = React.useRef(Date.now());

  React.useEffect(() => {
    const renew = () => {
      last.current = Date.now();
      void refreshSession().then((ok) => {
        if (!ok) setSignedOut(true);
      });
    };
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') renew();
    }, KEEP_ALIVE_MS);
    /* A laptop lid closed over lunch: timers do not run while it sleeps, so
       renew on the way back rather than waiting for the next tick. */
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - last.current > KEEP_ALIVE_MS) renew();
    };
    const onSignedOut = () => setSignedOut(true);

    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener(SIGNED_OUT_EVENT, onSignedOut);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener(SIGNED_OUT_EVENT, onSignedOut);
    };
  }, []);

  async function tryAgain() {
    setChecking(true);
    const ok = await refreshSession();
    setChecking(false);
    if (ok) setSignedOut(false);
  }

  return (
    <Dialog open={signedOut} onOpenChange={setSignedOut}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Your session has ended</DialogTitle>
          <DialogDescription>
            Nothing on this page has been lost — do not reload it. Sign in again in a new tab, then come
            back here, press Try again, and save.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => window.open('/login?next=/signed-in', '_blank', 'noopener')}>
            Sign in in a new tab
          </Button>
          <Button onClick={tryAgain} disabled={checking}>
            {checking ? 'Checking…' : 'Try again'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
