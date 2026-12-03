/*
 * Theme token contract (Theme Management, D-30). Must stay identical to public._theme_token_keys() in
 * supabase/migrations/20261204000021_themes.sql — tests/theme-tokens.test.mjs checks both, and checks that the
 * seeded Original Dark / Premium Minimal Light values equal app/globals.css.
 * Each key maps to the CSS variable --color-<key>.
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
