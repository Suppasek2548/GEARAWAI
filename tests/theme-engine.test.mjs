// D-30 — Theme Engine: generated CSS, the Published-themes config and the no-flash <head> script.
// Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { buildThemeAssets, FALLBACK_THEME_CONFIG, THEME_TOKEN_KEYS } from "../lib/theme-tokens.ts";
import { themeInitScript, resolveTheme, THEME_KEY, THEME_ACCOUNT_KEY } from "../lib/theme.ts";

const sql = fs.readFileSync(
  new URL("../supabase/migrations/20261204000021_themes.sql", import.meta.url),
  "utf8",
);
const css = fs.readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

/** The 3 seeded rows exactly as the migration inserts them. */
const seedRows = [
  ...sql.matchAll(
    /\('([a-z0-9-]+)', '([^']*)', '[^']*', '(dark|light)',\s*'(\{[\s\S]*?\})'::jsonb,\s*(\d+), (\d+), '(\w+)', '(\w+)', (true|false), (true|false)\)/g,
  ),
].map((m) => ({
  key: m[1],
  name: m[2],
  base_mode: m[3],
  tokens: JSON.parse(m[4]),
  radius_card: Number(m[5]),
  radius_btn: Number(m[6]),
  shadow_level: m[7],
  is_default: m[9] === "true",
  is_system: m[10] === "true",
}));

/** custom properties of one generated rule */
function decls(cssText, key) {
  const m = cssText.match(new RegExp(`:root\\[data-theme="${key}"\\]\\{([^}]*)\\}`));
  return m
    ? Object.fromEntries(
        m[1].split(";").map((d) => [d.slice(0, d.indexOf(":")), d.slice(d.indexOf(":") + 1)]),
      )
    : null;
}
/** declarations of the first CSS block starting with `opener` (values with spaces kept) */
function cssBlock(opener) {
  const start = css.indexOf(opener);
  const body = css.slice(start, css.indexOf("}", start)).replace(/\/\*[\s\S]*?\*\//g, "");
  return Object.fromEntries(
    [...body.matchAll(/(--[a-z-]+|color-scheme):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]),
  );
}

const assets = buildThemeAssets(seedRows);

test("E1 seed rows parsed (3)", () => assert.equal(seedRows.length, 3));

test("E2 Original Dark is never emitted (Dark keeps rendering from @theme only)", () => {
  assert.equal(decls(assets.css, "dark"), null);
  assert.ok(!assets.css.includes('data-theme="dark"'));
});

test("E3 generated Premium Minimal Light = the globals.css Light block exactly (tokens + shadows)", () => {
  const gen = decls(assets.css, "light");
  const light = { ...cssBlock("@theme {"), ...cssBlock(':root[data-theme="light"] {') };
  for (const k of THEME_TOKEN_KEYS) assert.equal(gen[`--color-${k}`], light[`--color-${k}`], k);
  for (const k of [
    "--shadow-card",
    "--shadow-glow",
    "--shadow-action-hover",
    "--radius-card",
    "--radius-btn",
  ])
    assert.equal(gen[k], light[k], k);
  assert.equal(gen["color-scheme"], "light");
});

test("E4 a dark theme's effect shadows follow the Dark formulas (same as @theme for Dark's colours)", () => {
  const dark = seedRows.find((r) => r.key === "dark");
  const copy = { ...dark, key: "midnight", name: "Midnight", is_system: false, is_default: false };
  const gen = decls(buildThemeAssets([dark, copy]).css, "midnight");
  const root = cssBlock("@theme {");
  for (const k of [
    "--shadow-glow",
    "--shadow-action-hover",
    "--shadow-card",
    "--radius-card",
    "--radius-btn",
  ])
    assert.equal(gen[k], root[k], k);
  for (const k of THEME_TOKEN_KEYS) assert.equal(gen[`--color-${k}`], root[`--color-${k}`], k);
});

test("E5 Lavender Light emitted with its own values; never var()", () => {
  const gen = decls(assets.css, "lavender-light");
  assert.equal(gen["--color-highlight"], "#6c48c5");
  assert.equal(gen["--color-canvas"], "#fff7f7");
  assert.ok(!assets.css.includes("var("));
});

test("E6 config: Default first, all 3 Published, canvas + action swatches", () => {
  assert.equal(assets.config.d, "dark");
  assert.deepEqual(
    assets.config.t.map((o) => o.k),
    ["dark", "lavender-light", "light"],
  );
  assert.deepEqual(assets.config.t[0], {
    k: "dark",
    n: "Original Dark",
    m: "dark",
    c: "#0a0b1e",
    a: "#e3ef4f",
  });
});

test("E7 invalid rows are skipped, not emitted (bad key / colour / radius / shadow)", () => {
  const dark = seedRows.find((r) => r.key === "dark");
  const bad = [
    { ...dark, key: 'x"]{}*{color:red', is_system: false, is_default: false },
    {
      ...dark,
      key: "b1",
      is_system: false,
      is_default: false,
      tokens: { ...dark.tokens, canvas: "red;x:y" },
    },
    { ...dark, key: "b2", is_system: false, is_default: false, radius_card: 99 },
    { ...dark, key: "b3", is_system: false, is_default: false, shadow_level: "xl" },
  ];
  const out = buildThemeAssets([dark, ...bad]);
  assert.equal(out.css, "");
  assert.deepEqual(
    out.config.t.map((o) => o.k),
    ["dark"],
  );
});

test("E8 no readable Original Dark → fallback config (Dark + Light from globals.css)", () => {
  assert.deepEqual(buildThemeAssets([]), { css: "", config: FALLBACK_THEME_CONFIG });
});

test("E9 Default changed by Admin → config Default follows", () => {
  const rows = seedRows.map((r) => ({ ...r, is_default: r.key === "lavender-light" }));
  const { config } = buildThemeAssets(rows);
  assert.equal(config.d, "lavender-light");
  assert.equal(config.t[0].k, "lavender-light");
});

/* ---------------- no-flash script, run in a fake browser ---------------- */
function runScript(cfg, storage) {
  const store = new Map(Object.entries(storage));
  const attrs = {};
  const window = {};
  const document = { documentElement: { setAttribute: (k, v) => (attrs[k] = v) } };
  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    removeItem: (k) => store.delete(k),
  };
  new Function("window", "document", "localStorage", themeInitScript(cfg))(window, document, localStorage);
  return { attrs, store, window };
}

test("S1 nothing stored → site Default, guest scope", () => {
  const { attrs } = runScript(assets.config, {});
  assert.deepEqual(attrs, {
    "data-theme": "dark",
    "data-theme-mode": "dark",
    "data-theme-pref": "default",
    "data-theme-scope": "guest",
  });
});

test("S2 legacy D-28 'light' keeps working as the Premium Minimal Light key", () => {
  const { attrs } = runScript(assets.config, { [THEME_KEY]: "light" });
  assert.equal(attrs["data-theme"], "light");
  assert.equal(attrs["data-theme-mode"], "light");
});

test("S3 legacy 'system' → removed, follows the Default", () => {
  const { attrs, store } = runScript(assets.config, { [THEME_KEY]: "system" });
  assert.equal(attrs["data-theme"], "dark");
  assert.equal(attrs["data-theme-pref"], "default");
  assert.equal(store.has(THEME_KEY), false);
});

test("S4 signed in: account choice wins over the guest choice; '' = Default", () => {
  let r = runScript(assets.config, { [THEME_KEY]: "light", [THEME_ACCOUNT_KEY]: "lavender-light" });
  assert.equal(r.attrs["data-theme"], "lavender-light");
  assert.equal(r.attrs["data-theme-scope"], "account");
  r = runScript(assets.config, { [THEME_KEY]: "light", [THEME_ACCOUNT_KEY]: "" });
  assert.equal(r.attrs["data-theme"], "dark");
  assert.equal(r.attrs["data-theme-pref"], "default");
  assert.equal(r.attrs["data-theme-scope"], "account");
});

test("S5 a theme that is no longer Published → Default (the stored choice is left alone)", () => {
  const { attrs, store } = runScript(assets.config, { [THEME_KEY]: "deleted-theme" });
  assert.equal(attrs["data-theme"], "dark");
  assert.equal(store.get(THEME_KEY), "deleted-theme");
});

test("S6 users who never chose follow a new Default; users who chose keep theirs", () => {
  const cfg = buildThemeAssets(seedRows.map((r) => ({ ...r, is_default: r.key === "light" }))).config;
  assert.equal(runScript(cfg, {}).attrs["data-theme"], "light");
  assert.equal(runScript(cfg, { [THEME_KEY]: "dark" }).attrs["data-theme"], "dark");
});

test("S7 storage blocked → Default, no crash", () => {
  const attrs = {};
  const document = { documentElement: { setAttribute: (k, v) => (attrs[k] = v) } };
  const localStorage = {
    getItem: () => {
      throw new Error("blocked");
    },
  };
  new Function("window", "document", "localStorage", themeInitScript(assets.config))(
    {},
    document,
    localStorage,
  );
  assert.equal(attrs["data-theme"], "dark");
});

test("S8 a theme name cannot break out of the <script> tag", () => {
  const cfg = {
    d: "dark",
    t: [{ k: "dark", n: "</script><script>alert(1)</script>", m: "dark", c: "#000000", a: "#ffffff" }],
  };
  const s = themeInitScript(cfg);
  assert.ok(!s.includes("</script"));
  assert.equal(runScript(cfg, {}).window.__gwThemes.t[0].n, cfg.t[0].n);
});

test("S9 resolveTheme (client) matches the script", () => {
  assert.equal(resolveTheme(assets.config, "light").k, "light");
  assert.equal(resolveTheme(assets.config, "").k, "dark");
  assert.equal(resolveTheme(assets.config, "nope").k, "dark");
});
