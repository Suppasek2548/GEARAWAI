// D-30 — the theme token contract is the same in TypeScript, in the SQL migration and in app/globals.css.
// Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { THEME_TOKEN_KEYS, MAX_THEMES, THEME_KEY_RE, isValidThemeTokens } from "../lib/theme-tokens.ts";

const sql = fs.readFileSync(
  new URL("../supabase/migrations/20261204000021_themes.sql", import.meta.url),
  "utf8",
);
const css = fs.readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

/** --color-* declarations inside the first block that starts with `opener` */
function cssBlock(opener) {
  const start = css.indexOf(opener);
  assert.ok(start >= 0, `missing ${opener} in globals.css`);
  const body = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries(
    [...body.matchAll(/--color-([a-z-]+):\s*(#[0-9a-f]{6})\s*;/g)].map((m) => [m[1], m[2]]),
  );
}
const darkCss = cssBlock("@theme {");
const schemeDarkCss = cssBlock("@utility scheme-dark {");
const lightCss = { ...darkCss, ...cssBlock(':root[data-theme="light"] {') };

const sqlKeys = [
  ...sql.match(/_theme_token_keys\(\)[\s\S]*?array\[([\s\S]*?)\]::text\[\]/)[1].matchAll(/'([a-z-]+)'/g),
].map((m) => m[1]);
const seeds = Object.fromEntries(
  [...sql.matchAll(/\('([a-z0-9-]+)', '[^']*', '[^']*', '(dark|light)',\s*'(\{[\s\S]*?\})'::jsonb/g)].map(
    (m) => [m[1], { mode: m[2], tokens: JSON.parse(m[3]) }],
  ),
);

test("T1 SQL token keys = TypeScript token keys (same order, no duplicates)", () => {
  assert.deepEqual(sqlKeys, [...THEME_TOKEN_KEYS]);
  assert.equal(new Set(THEME_TOKEN_KEYS).size, THEME_TOKEN_KEYS.length);
});

test("T2 every token exists in the Dark @theme block (so --color-<key> utilities are generated)", () => {
  for (const k of THEME_TOKEN_KEYS) assert.ok(darkCss[k], `--color-${k} missing from @theme`);
});

test("T3 exactly 3 seeds, all valid, leaving 2 of the 5 slots free", () => {
  assert.deepEqual(Object.keys(seeds).sort(), ["dark", "lavender-light", "light"]);
  assert.equal(MAX_THEMES - Object.keys(seeds).length, 2);
  for (const [key, s] of Object.entries(seeds)) {
    assert.ok(THEME_KEY_RE.test(key), key);
    assert.ok(isValidThemeTokens(s.tokens), `${key} tokens`);
  }
});

test("T4 Original Dark seed = current Dark values exactly (Dark must not change)", () => {
  assert.equal(seeds.dark.mode, "dark");
  for (const k of THEME_TOKEN_KEYS) assert.equal(seeds.dark.tokens[k], darkCss[k], k);
});

test("T5 .scheme-dark re-declares the same Dark values", () => {
  for (const [k, v] of Object.entries(schemeDarkCss)) assert.equal(v, darkCss[k], k);
});

test("T6 Premium Minimal Light seed = current Light values exactly", () => {
  assert.equal(seeds.light.mode, "light");
  for (const k of THEME_TOKEN_KEYS) assert.equal(seeds.light.tokens[k], lightCss[k], k);
});

test("T7 Lavender Light uses the agreed Highlight #6C48C5", () => {
  assert.equal(seeds["lavender-light"].mode, "light");
  assert.equal(seeds["lavender-light"].tokens.highlight, "#6c48c5");
  assert.equal(seeds["lavender-light"].tokens["highlight-bg"], "#6c48c5");
});

test("T8 isValidThemeTokens rejects missing, extra, upper-case and short values", () => {
  const ok = { ...seeds.dark.tokens };
  assert.ok(isValidThemeTokens(ok));
  const missing = { ...ok };
  delete missing.canvas;
  assert.equal(isValidThemeTokens(missing), false);
  assert.equal(isValidThemeTokens({ ...ok, extra: "#000000" }), false);
  assert.equal(isValidThemeTokens({ ...ok, canvas: "#0A0B1E" }), false);
  assert.equal(isValidThemeTokens({ ...ok, canvas: "#fff" }), false);
  assert.equal(isValidThemeTokens({ ...ok, canvas: "red; x: y" }), false);
  assert.equal(isValidThemeTokens(null), false);
  assert.equal(isValidThemeTokens([]), false);
});

test("T9 theme keys: lower-case slug, 1–40 chars", () => {
  for (const k of ["a", "dark", "lavender-light", "x".repeat(40)]) assert.ok(THEME_KEY_RE.test(k), k);
  for (const k of ["", "-a", "a-", "Dark", "a_b", "x".repeat(41), "a b"])
    assert.equal(THEME_KEY_RE.test(k), false, k);
});
