// D-30 Phase E — Admin Theme Editor helpers: preview declarations, editor groups, contrast checks.
// Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  contrastRatio,
  contrastWarnings,
  THEME_CONTRAST_PAIRS,
  THEME_TOKEN_GROUPS,
  THEME_TOKEN_KEYS,
  themeCss,
  themeDeclarations,
} from "../lib/theme-tokens.ts";

const sql = fs.readFileSync(
  new URL("../supabase/migrations/20261204000021_themes.sql", import.meta.url),
  "utf8",
);
const seeds = Object.fromEntries(
  [
    ...sql.matchAll(
      /\('([a-z0-9-]+)', '[^']*', '[^']*', '(dark|light)',\s*'(\{[\s\S]*?\})'::jsonb,\s*(\d+), (\d+), '(\w+)'/g,
    ),
  ].map((m) => [
    m[1],
    {
      key: m[1],
      base_mode: m[2],
      tokens: JSON.parse(m[3]),
      radius_card: Number(m[4]),
      radius_btn: Number(m[5]),
      shadow_level: m[6],
      is_default: false,
      is_system: false,
      name: m[1],
    },
  ]),
);

test("P1 the live preview sets exactly the declarations the stylesheet emits", () => {
  for (const s of Object.values(seeds)) {
    const fromDecls = themeDeclarations(s)
      .map(([p, v]) => `${p}:${v}`)
      .join(";");
    assert.equal(themeCss(s), `:root[data-theme="${s.key}"]{color-scheme:${s.base_mode};${fromDecls}}`);
    assert.equal(themeDeclarations(s).length, THEME_TOKEN_KEYS.length + 5);
  }
});

test("P2 editor groups list every contract key exactly once", () => {
  const keys = THEME_TOKEN_GROUPS.flatMap((g) => g.tokens.map((t) => t.key));
  assert.equal(keys.length, THEME_TOKEN_KEYS.length);
  assert.deepEqual([...keys].sort(), [...THEME_TOKEN_KEYS].sort());
  for (const g of THEME_TOKEN_GROUPS) for (const t of g.tokens) assert.ok(t.label.trim(), t.key);
});

test("P3 contrast ratio matches WCAG reference values", () => {
  assert.equal(contrastRatio("#000000", "#ffffff"), 21);
  assert.equal(contrastRatio("#ffffff", "#ffffff"), 1);
  assert.equal(contrastRatio("#ffffff", "#000000"), contrastRatio("#000000", "#ffffff"));
  assert.ok(Math.abs(contrastRatio("#767676", "#ffffff") - 4.54) < 0.01); // the classic AA grey
});

test("P4 contrast pairs use contract keys and sane minimums", () => {
  for (const p of THEME_CONTRAST_PAIRS) {
    assert.ok(THEME_TOKEN_KEYS.includes(p.fg) && THEME_TOKEN_KEYS.includes(p.bg), `${p.fg}/${p.bg}`);
    assert.ok(p.min === 3 || p.min === 4.5);
  }
});

test("P5 warnings flag a bad pair, worst first, and nothing when all pass", () => {
  const t = Object.fromEntries(THEME_TOKEN_KEYS.map((k) => [k, "#000000"]));
  for (const k of ["canvas", "canvas-alt", "surface", "card", "modal", "dropdown", "input", "elevated"])
    t[k] = "#ffffff";
  for (const k of [
    "action",
    "action-hover",
    "brand-primary",
    "btn-secondary",
    "brand-accent",
    "highlight-bg",
  ])
    t[k] = "#000000";
  for (const k of ["on-action", "on-primary", "on-accent", "on-highlight"]) t[k] = "#ffffff";
  assert.deepEqual(contrastWarnings(t), []);
  t["ink-soft"] = "#bbbbbb";
  t["on-action"] = "#111111";
  const w = contrastWarnings(t);
  assert.ok(w.some((x) => x.fg === "ink-soft"));
  assert.equal(w[0].fg, "on-action"); // ~1.1:1 is worse than ink-soft's ~1.9:1
});

test("P6 seeded themes: report contrast warnings (informational)", () => {
  for (const s of Object.values(seeds)) {
    const w = contrastWarnings(s.tokens);
    console.log(
      `${s.key}: ${w.length} warning(s)${w.length ? " — " : ""}${w.map((x) => `${x.fg}/${x.bg} ${x.ratio.toFixed(2)}`).join(", ")}`,
    );
  }
  assert.equal(Object.keys(seeds).length, 3);
});
