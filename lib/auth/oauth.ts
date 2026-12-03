/**
 * D-27 — where to send the user after "Continue with Google". Pure (no imports) so `node --test` can load it
 * (tests/oauth.test.mjs).
 *
 * Returns a same-site path, or "" meaning "pick the home for the user's role" (/admin or /dashboard), decided
 * by the callback from the database — never from Google metadata. Same rules as safeRedirectPath() (relative
 * path only, no //host or /\host), plus: no backslash, whitespace or control characters anywhere, and never
 * an auth page. /reset-password is refused on purpose, so an OAuth sign-in can never land on the
 * recovery-only page.
 */
const BLOCKED = ["/reset-password", "/auth", "/login", "/register"];

export function oauthNextPath(raw: unknown): string {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 512) return "";
  if (!raw.startsWith("/") || raw.startsWith("//")) return "";
  if (/[\\\s\u0000-\u001f\u007f]/.test(raw)) return "";
  const pathOnly = raw.split(/[?#]/)[0].toLowerCase();
  if (BLOCKED.some((p) => pathOnly === p || pathOnly.startsWith(`${p}/`))) return "";
  return raw;
}

/** Callback error → the reason shown on /login?error=… (a user pressing Cancel at Google is not a failure). */
export function oauthErrorReason(
  error: string | null,
  errorCode: string | null,
): "oauth_cancelled" | "oauth_failed" {
  return error === "access_denied" || errorCode === "access_denied" ? "oauth_cancelled" : "oauth_failed";
}
