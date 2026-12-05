import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Signed in' };

/**
 * Where the "Sign in in a new tab" button lands after the password.
 *
 * That button exists so that a session which ran out while somebody was
 * writing does not cost them the writing: they sign in here, in a second tab,
 * and go back to the first, where everything they typed is still on the
 * screen. So this page says only that, and does not send them anywhere.
 */
export default function SignedInPage() {
  return (
    <div className="w-full max-w-sm rounded-lg border bg-background p-6 text-center shadow-sm">
      <h1 className="text-lg font-semibold">You are signed in again</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Close this tab and go back to the one you were working in. Your changes are still there —
        press Save again.
      </p>
    </div>
  );
}
