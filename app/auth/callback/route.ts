import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { RECOVERY_COOKIE, RECOVERY_COOKIE_MAX_AGE } from "@/lib/auth/recovery";
import { oauthErrorReason, oauthNextPath } from "@/lib/auth/oauth";
import { safeRedirectPath } from "@/lib/utils/redirect";

/**
 * Supabase Auth landing (PKCE). Two flows:
 * 1. Password-reset e-mail: resetPasswordForEmail(…, { redirectTo: "<origin>/auth/callback?next=/reset-password" })
 *    Supabase verifies the link, then redirects here with ?code=… (or ?error=… when the link is
 *    expired/invalid). We exchange the code for a session and mark it as a recovery session.
 * 2. Continue with Google (D-27): ?flow=oauth — handled by oauthCallback(); never a recovery session.
 */
export async function GET(request: NextRequest) {
  if (request.nextUrl.searchParams.get("flow") === "oauth") return oauthCallback(request);

  const { searchParams, origin } = request.nextUrl;
  const next = safeRedirectPath(searchParams.get("next"), "/login");
  const isRecovery = next === "/reset-password";
  const fail = (reason: "expired" | "invalid") =>
    NextResponse.redirect(new URL(isRecovery ? `/reset-password?error=${reason}` : "/login", origin));

  // Supabase reports a bad link as ?error=access_denied&error_code=otp_expired …
  const errorCode = searchParams.get("error_code") ?? searchParams.get("error");
  if (errorCode) return fail(/expired/i.test(errorCode) ? "expired" : "invalid");

  const code = searchParams.get("code");
  if (!code) return fail("invalid");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  // e.g. code already used, expired, or the PKCE verifier cookie is missing (link opened in another browser)
  if (error || !data.user) return fail(/expired/i.test(error?.message ?? "") ? "expired" : "invalid");

  const response = NextResponse.redirect(new URL(next, origin));
  if (isRecovery) {
    response.cookies.set(RECOVERY_COOKIE, data.user.id, {
      httpOnly: true,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
      path: "/",
      maxAge: RECOVERY_COOKIE_MAX_AGE,
    });
  }
  return response;
}

/**
 * Google sign-in return (D-27). Cancel at Google → /login?error=oauth_cancelled; any other problem →
 * /login?error=oauth_failed. On success go to the requested same-site page, or the home for the role that is
 * stored in the database (Google metadata never decides the role). No recovery cookie is ever set here, and
 * a leftover one is cleared, so a Google sign-in cannot open /reset-password.
 */
async function oauthCallback(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const fail = (reason: "oauth_cancelled" | "oauth_failed") =>
    NextResponse.redirect(new URL(`/login?error=${reason}`, origin));

  const error = searchParams.get("error");
  const errorCode = searchParams.get("error_code");
  if (error || errorCode) return fail(oauthErrorReason(error, errorCode));

  const code = searchParams.get("code");
  if (!code) return fail("oauth_failed");

  const supabase = await createClient();
  const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  // e.g. code reused/expired, or the PKCE verifier cookie is missing (started in another browser)
  if (exchangeError || !data.user) return fail("oauth_failed");

  let next = oauthNextPath(searchParams.get("next"));
  if (!next) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, account_status")
      .eq("id", data.user.id)
      .maybeSingle();
    next = profile?.role === "admin" && profile.account_status === "active" ? "/admin" : "/dashboard";
  }

  const response = NextResponse.redirect(new URL(next, origin));
  response.cookies.delete(RECOVERY_COOKIE);
  return response;
}
