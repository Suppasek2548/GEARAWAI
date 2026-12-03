// D-27 — Google sign-in redirect rules. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { oauthErrorReason, oauthNextPath } from "../lib/auth/oauth.ts";

const keep = (v) => assert.equal(oauthNextPath(v), v);
const home = (v) => assert.equal(oauthNextPath(v), "");

test("O1 empty / missing → role home", () => {
  home("");
  home(null);
  home(undefined);
  home(42);
});
test("O2 normal same-site paths are kept", () => {
  keep("/cart");
  keep("/dashboard");
  keep("/shop/razer-deathadder-v3-pro");
  keep("/checkout?coupon=WELCOME10");
  keep("/admin/orders");
});
test("O3 other hosts are refused", () => {
  home("https://evil.com");
  home("//evil.com");
  home("/\\evil.com");
  home("http:/evil.com");
  home("evil.com");
  home("javascript:alert(1)");
});
test("O4 backslash, whitespace and control characters are refused", () => {
  home("/cart\\..\\evil");
  home("/cart path");
  home("/cart\n");
  home("/cart\u0000");
});
test("O5 auth pages are refused (never the recovery-only page)", () => {
  home("/reset-password");
  home("/reset-password?x=1");
  home("/RESET-PASSWORD");
  home("/auth/callback?next=/reset-password");
  home("/login");
  home("/login?redirect=/cart");
  home("/register");
});
test("O6 look-alikes of blocked pages are allowed", () => {
  keep("/reset-passwords-faq");
  keep("/registered-users");
});
test("O7 over-long input is refused", () => home("/" + "a".repeat(600)));
test("O8 error reasons", () => {
  assert.equal(oauthErrorReason("access_denied", null), "oauth_cancelled");
  assert.equal(oauthErrorReason(null, "access_denied"), "oauth_cancelled");
  assert.equal(oauthErrorReason("server_error", "unexpected_failure"), "oauth_failed");
  assert.equal(oauthErrorReason(null, null), "oauth_failed");
});
