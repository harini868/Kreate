// apps/web/src/providers/konsole-session.ts
//
// Local persistence for the Konsole login session. Kept separate from
// konsole.ts (the pure API client) so storage concerns don't leak into the
// fetch logic. Stores the raw KonsoleLoginResponse as-is (no normalization),
// matching konsole.ts's decision to mirror Konsole's JSON shape exactly.
// NOTE: expires_at on KonsoleLoginResponse is epoch SECONDS, not
// milliseconds — every comparison against Date.now() below multiplies by
// 1000 to account for that.

import type { KonsoleLoginResponse } from './konsole';

const KONSOLE_SESSION_KEY = 'open-design:konsole-session';

export function saveKonsoleSession(session: KonsoleLoginResponse): void {
  try {
    localStorage.setItem(KONSOLE_SESSION_KEY, JSON.stringify(session));
  } catch {
    // localStorage unavailable (private mode / quota) — session just won't
    // survive a reload; the user can sign in again.
  }
}

export function loadKonsoleSession(): KonsoleLoginResponse | null {
  try {
    const raw = localStorage.getItem(KONSOLE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as KonsoleLoginResponse;
    if (!parsed?.token || !parsed?.expires_at) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearKonsoleSession(): void {
  try {
    localStorage.removeItem(KONSOLE_SESSION_KEY);
  } catch {
    // ignore
  }
}

/** Returns a live (non-expired) session, clearing it out if it has lapsed. */
export function getValidKonsoleSession(): KonsoleLoginResponse | null {
  const session = loadKonsoleSession();
  if (!session) return null;
  // expires_at is epoch SECONDS; Date.now() is milliseconds.
  if (Date.now() >= session.expires_at * 1000) {
    clearKonsoleSession();
    return null;
  }
  return session;
}