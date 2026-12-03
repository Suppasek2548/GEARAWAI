/*
 * Theme token contract (Theme Management, D-30). Must stay identical to public._theme_token_keys() in
 * supabase/migrations/20261204000021_themes.sql — tests/theme-tokens.test.mjs checks both, and checks that the
 * seeded Original Dark / Premium Minimal Light values equal app/globals.css.
 * Each key maps to the CSS variable --color-<key>.
 *
 * The bottom half is the Theme Engine's CSS generator: pure functions (no DB, no DOM, no imports) so
 * tests/theme-engine.test.mjs can run them directly. Original Dark (is_system) is never emitted: it is the @theme
 * default in app/globals.css, so Dark renders from exactly the same CSS as before. Every other Published theme
 * becomes :root[data-theme="<key>"]{…} with literal values only (never var()), unlayered, so it wins over the
 * @layer theme / @layer base defaults.
 */
export const THEME_TOKEN_KEYS = [
  // Background
  "canvas",
  "canvas-alt",
  "surface",
  "elevated",
  "line",
  // Text
  "ink",
  "ink-soft",
  "ink-muted",
  "on-primary",
  "on-accent",
  // Brand
  "brand-primary",
  "primary-hover",
  "brand-secondary",
  "brand-accent",
  "highlight",
  "highlight-bg",
  "on-highlight",
  // Components
  "card",
  "card-border",
  "action",
  "action-hover",
  "on-action",
  "btn-secondary",
  "input",
  "input-border",
  "input-text",
  "focus",
  "dropdown",
  "modal",
  "link",
  // Status
  "success",
  "warning",
  "danger",
  "info",
] as const;

export type ThemeTokenKey = (typeof THEME_TOKEN_KEYS)[number];
export type ThemeTokens = Record<ThemeTokenKey, string>;

/** Theme templates in the whole system (Original Dark included), not just Published ones. */
export const MAX_THEMES = 5;
export const THEME_RADIUS_MIN = 0;
export const THEME_RADIUS_MAX = 24;
export const THEME_SHADOW_LEVELS = ["none", "sm", "md", "lg"] as const;
export type ThemeShadowLevel = (typeof THEME_SHADOW_LEVELS)[number];
export const THEME_STATUSES = ["draft", "published", "disabled"] as const;
export type ThemeStatus = (typeof THEME_STATUSES)[number];
export type ThemeBaseMode = "dark" | "light";

/** Same rule as the SQL: lowercase #rrggbb only. */
export const THEME_COLOR_RE = /^#[0-9a-f]{6}$/;
/** Same rule as the SQL key check (1–40 chars, a–z 0–9 and inner dashes; "system" is reserved). */
export const THEME_KEY_RE = /^[a-z0-9]([a-z0-9-]{0,38}[a-z0-9])?$/;

/** Mirrors public._theme_tokens_valid(): exactly the contract keys, every value a lowercase #rrggbb. */
export function isValidThemeTokens(value: unknown): value is ThemeTokens {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const keys = Object.keys(value);
  if (keys.length !== THEME_TOKEN_KEYS.length) return false;
  return THEME_TOKEN_KEYS.every((k) => {
    const v = (value as Record<string, unknown>)[k];
    return typeof v === "string" && THEME_COLOR_RE.test(v);
  });
}

export type ThemeRow = {
  key: string;
  name: string;
  base_mode: string;
  tokens: unknown;
  radius_card: number;
  radius_btn: number;
  shadow_level: string;
  is_default: boolean;
  is_system: boolean;
};

/** One Published theme as the browser sees it. k key · n name · m base mode · c canvas · a action (swatch). */
export type ThemeOption = { k: string; n: string; m: ThemeBaseMode; c: string; a: string };
/** d = the site Default key; t = Published themes in display order. */
export type ThemeConfig = { d: string; t: ThemeOption[] };

/** Used when the database cannot be read: both themes still exist as CSS in globals.css. */
export const FALLBACK_THEME_CONFIG: ThemeConfig = {
  d: "dark",
  t: [
    { k: "dark", n: "Original Dark", m: "dark", c: "#0a0b1e", a: "#e3ef4f" },
    { k: "light", n: "Premium Minimal Light", m: "light", c: "#f5f5f5", a: "#1f06ac" },
  ],
};

const rgb = (hex: string) =>
  `${parseInt(hex.slice(1, 3), 16)} ${parseInt(hex.slice(3, 5), 16)} ${parseInt(hex.slice(5, 7), 16)}`;

/** Card shadow per level. "sm" on a light theme = the D-28 Light card shadow. */
const CARD_SHADOWS: Record<ThemeBaseMode, Record<ThemeShadowLevel, string>> = {
  light: {
    none: "none",
    sm: "0 1px 2px rgb(24 24 27 / 0.04), 0 4px 12px rgb(24 24 27 / 0.05)",
    md: "0 2px 4px rgb(24 24 27 / 0.06), 0 8px 24px rgb(24 24 27 / 0.08)",
    lg: "0 4px 8px rgb(24 24 27 / 0.08), 0 16px 40px rgb(24 24 27 / 0.12)",
  },
  dark: {
    none: "none",
    sm: "0 1px 2px rgb(0 0 0 / 0.3), 0 4px 12px rgb(0 0 0 / 0.25)",
    md: "0 2px 4px rgb(0 0 0 / 0.35), 0 8px 24px rgb(0 0 0 / 0.35)",
    lg: "0 4px 8px rgb(0 0 0 / 0.4), 0 16px 40px rgb(0 0 0 / 0.45)",
  },
};

/** Glow + primary-button hover shadows, same formulas as globals.css (Dark @theme / D-28 Light). */
function effectShadows(mode: ThemeBaseMode, t: ThemeTokens) {
  return mode === "dark"
    ? {
        glow: `0 0 0 1px ${t["brand-accent"]}, 0 0 16px rgb(${rgb(t["brand-accent"])} / 0.35)`,
        actionHover: `0 0 16px rgb(${rgb(t.action)} / 0.35)`,
      }
    : {
        glow: `0 0 0 1px ${t["brand-accent"]}, 0 6px 18px rgb(${rgb(t["brand-primary"])} / 0.16)`,
        actionHover: `0 6px 16px rgb(${rgb(t.action)} / 0.25)`,
      };
}

const isMode = (v: string): v is ThemeBaseMode => v === "dark" || v === "light";
const isShadow = (v: string): v is ThemeShadowLevel => v === "none" || v === "sm" || v === "md" || v === "lg";
const isRadius = (v: unknown): v is number =>
  Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 24;

/** Re-checks a row against the contract (the database already enforces it); bad rows are skipped, not emitted. */
export function isRenderableTheme<R extends ThemeRow>(
  r: R,
): r is R & { tokens: ThemeTokens; base_mode: ThemeBaseMode } {
  return (
    THEME_KEY_RE.test(r.key) &&
    isMode(r.base_mode) &&
    isShadow(r.shadow_level) &&
    isRadius(r.radius_card) &&
    isRadius(r.radius_btn) &&
    isValidThemeTokens(r.tokens)
  );
}

/** The look of one theme, without its identity (the Admin editor previews unsaved values with this). */
export type ThemeLook = {
  base_mode: ThemeBaseMode;
  tokens: ThemeTokens;
  radius_card: number;
  radius_btn: number;
  shadow_level: string;
};

/**
 * CSS custom properties for one theme, as [property, value] pairs. themeCss() writes them into the stylesheet;
 * the Admin live preview sets the same pairs as inline styles on a wrapper, so the preview is the real thing.
 */
export function themeDeclarations(r: ThemeLook): [string, string][] {
  const fx = effectShadows(r.base_mode, r.tokens);
  return [
    ...THEME_TOKEN_KEYS.map((k): [string, string] => [`--color-${k}`, r.tokens[k]]),
    ["--radius-card", `${r.radius_card}px`],
    ["--radius-btn", `${r.radius_btn}px`],
    ["--shadow-card", CARD_SHADOWS[r.base_mode][r.shadow_level as ThemeShadowLevel]],
    ["--shadow-glow", fx.glow],
    ["--shadow-action-hover", fx.actionHover],
  ];
}

/** CSS for one theme. Values are validated hex / integers, so nothing user-typed reaches the stylesheet raw. */
export function themeCss(r: ThemeRow & { tokens: ThemeTokens; base_mode: ThemeBaseMode }): string {
  const decls = [`color-scheme:${r.base_mode}`, ...themeDeclarations(r).map(([p, v]) => `${p}:${v}`)];
  return `:root[data-theme="${r.key}"]{${decls.join(";")}}`;
}

/* ---------------- Theme Editor helpers (Admin, Phase E) ---------------- */

/** Editor groups and Thai labels, in contract order. Every contract key appears exactly once (tested). */
export const THEME_TOKEN_GROUPS: { title: string; tokens: { key: ThemeTokenKey; label: string }[] }[] = [
  {
    title: "Background",
    tokens: [
      { key: "canvas", label: "พื้นหลังหลัก (Main Background)" },
      { key: "canvas-alt", label: "พื้นหลังรอง (แถบสลับ)" },
      { key: "surface", label: "Surface (Header / Sidebar)" },
      { key: "elevated", label: "Elevated Surface (Hover / Skeleton)" },
      { key: "line", label: "เส้นขอบและเส้นแบ่ง" },
    ],
  },
  {
    title: "Typography",
    tokens: [
      { key: "ink", label: "ตัวอักษรหลัก" },
      { key: "ink-soft", label: "ตัวอักษรรอง" },
      { key: "ink-muted", label: "ตัวอักษรจาง" },
      { key: "on-primary", label: "ตัวอักษรบนสี Primary / ปุ่มรอง" },
      { key: "on-accent", label: "ตัวอักษรบนสี Accent" },
    ],
  },
  {
    title: "Brand",
    tokens: [
      { key: "brand-primary", label: "Primary" },
      { key: "primary-hover", label: "Primary Hover" },
      { key: "brand-secondary", label: "Secondary" },
      { key: "brand-accent", label: "Accent" },
      { key: "highlight", label: "Highlight (ราคา / คะแนน)" },
      { key: "highlight-bg", label: "พื้น Highlight (รายการที่เลือก / Badge)" },
      { key: "on-highlight", label: "ตัวอักษรบนพื้น Highlight" },
    ],
  },
  {
    title: "Components",
    tokens: [
      { key: "card", label: "พื้นการ์ด" },
      { key: "card-border", label: "ขอบการ์ด" },
      { key: "action", label: "ปุ่มหลัก (Primary Button)" },
      { key: "action-hover", label: "ปุ่มหลักเมื่อชี้" },
      { key: "on-action", label: "ตัวอักษรบนปุ่มหลัก" },
      { key: "btn-secondary", label: "ปุ่มรอง (Secondary Button)" },
      { key: "input", label: "พื้นช่องกรอก" },
      { key: "input-border", label: "ขอบช่องกรอก" },
      { key: "input-text", label: "ตัวอักษรในช่องกรอก" },
      { key: "focus", label: "Focus Ring" },
      { key: "dropdown", label: "พื้นเมนู Dropdown" },
      { key: "modal", label: "พื้นหน้าต่าง Modal" },
      { key: "link", label: "ลิงก์และไอคอน" },
    ],
  },
  {
    title: "Status",
    tokens: [
      { key: "success", label: "Success" },
      { key: "warning", label: "Warning" },
      { key: "danger", label: "Danger" },
      { key: "info", label: "Info" },
    ],
  },
];

const channel = (v: number) => {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string) =>
  0.2126 * channel(parseInt(hex.slice(1, 3), 16)) +
  0.7152 * channel(parseInt(hex.slice(3, 5), 16)) +
  0.0722 * channel(parseInt(hex.slice(5, 7), 16));

/** WCAG 2.x contrast ratio of two #rrggbb colours (1–21). */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Text / background pairs the UI really draws, with the WCAG minimum for each: 4.5 for normal text, 3 for
 * muted hints and non-text parts (focus ring). Only warnings — the Admin can still save.
 */
export const THEME_CONTRAST_PAIRS: { fg: ThemeTokenKey; bg: ThemeTokenKey; min: number; label: string }[] = [
  { fg: "ink", bg: "canvas", min: 4.5, label: "ตัวอักษรหลักบนพื้นหลังหลัก" },
  { fg: "ink", bg: "card", min: 4.5, label: "ตัวอักษรหลักบนการ์ด" },
  { fg: "ink-soft", bg: "card", min: 4.5, label: "ตัวอักษรรองบนการ์ด" },
  { fg: "ink-soft", bg: "canvas", min: 4.5, label: "ตัวอักษรรองบนพื้นหลังหลัก" },
  { fg: "ink-muted", bg: "card", min: 3, label: "ตัวอักษรจางบนการ์ด" },
  { fg: "ink", bg: "surface", min: 4.5, label: "ตัวอักษรหลักบน Surface" },
  { fg: "ink", bg: "modal", min: 4.5, label: "ตัวอักษรใน Modal" },
  { fg: "ink", bg: "dropdown", min: 4.5, label: "ตัวอักษรในเมนู Dropdown" },
  { fg: "link", bg: "card", min: 4.5, label: "ลิงก์บนการ์ด" },
  { fg: "link", bg: "canvas", min: 4.5, label: "ลิงก์บนพื้นหลังหลัก" },
  { fg: "highlight", bg: "card", min: 4.5, label: "Highlight (ราคา) บนการ์ด" },
  { fg: "on-action", bg: "action", min: 4.5, label: "ตัวอักษรบนปุ่มหลัก" },
  { fg: "on-action", bg: "action-hover", min: 4.5, label: "ตัวอักษรบนปุ่มหลักเมื่อชี้" },
  { fg: "on-primary", bg: "brand-primary", min: 4.5, label: "ตัวอักษรบนสี Primary" },
  { fg: "on-primary", bg: "btn-secondary", min: 4.5, label: "ตัวอักษรบนปุ่มรอง" },
  { fg: "on-accent", bg: "brand-accent", min: 4.5, label: "ข้อความที่ลากเลือก (บนสี Accent)" },
  { fg: "on-highlight", bg: "highlight-bg", min: 4.5, label: "ตัวอักษรบนพื้น Highlight" },
  { fg: "input-text", bg: "input", min: 4.5, label: "ตัวอักษรในช่องกรอก" },
  { fg: "focus", bg: "canvas", min: 3, label: "Focus Ring บนพื้นหลังหลัก" },
  { fg: "success", bg: "card", min: 3, label: "Success บนการ์ด" },
  { fg: "warning", bg: "card", min: 3, label: "Warning บนการ์ด" },
  { fg: "danger", bg: "card", min: 3, label: "Danger บนการ์ด" },
];

/** Pairs below their minimum, worst first. */
export function contrastWarnings(tokens: ThemeTokens) {
  return THEME_CONTRAST_PAIRS.map((p) => ({ ...p, ratio: contrastRatio(tokens[p.fg], tokens[p.bg]) }))
    .filter((p) => p.ratio < p.min)
    .sort((a, b) => a.ratio / a.min - b.ratio / b.min);
}

/** Published rows (any order) → stylesheet + script config. The Default is listed first, then by name. */
export function buildThemeAssets(rows: ThemeRow[]): { css: string; config: ThemeConfig } {
  const ok = rows.filter(isRenderableTheme);
  if (!ok.some((r) => r.key === "dark")) return { css: "", config: FALLBACK_THEME_CONFIG };
  ok.sort((a, b) => Number(b.is_default) - Number(a.is_default) || a.name.localeCompare(b.name, "th"));
  const def = ok.find((r) => r.is_default) ?? ok.find((r) => r.key === "dark")!;
  return {
    css: ok
      .filter((r) => !r.is_system)
      .map(themeCss)
      .join("\n"),
    config: {
      d: def.key,
      t: ok.map((r) => ({ k: r.key, n: r.name, m: r.base_mode, c: r.tokens.canvas, a: r.tokens.action })),
    },
  };
}
