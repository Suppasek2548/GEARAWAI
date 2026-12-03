/**
 * Theme choice in the browser (D-28 → D-30 multi-theme). Shared by the no-flash <head> script, ThemeSync and
 * the header switcher.
 *
 * Storage (this device):
 *   localStorage["gw-theme"]          the guest's choice: a theme key, absent = site Default.
 *                                      Old D-28 values "dark" / "light" are theme keys too; "system" is dropped
 *                                      and treated as the Default (decision D-30).
 *   localStorage["gw-theme-account"]  the signed-in account's choice, copied from the database by ThemeSync:
 *                                      a key, or "" = follow the Default. Present only while signed in, so it
 *                                      wins over the guest choice; removed on logout → the guest choice returns.
 * <html> attributes (set before first paint):
 *   data-theme        resolved Published theme key (CSS from components/layout/theme-head.tsx / globals.css)
 *   data-theme-mode   "dark" | "light" — the theme's base mode (toaster, color-scheme consumers)
 *   data-theme-pref   the stored choice, or "default"
 *   data-theme-scope  "account" | "guest"
 */
import type { ThemeBaseMode, ThemeConfig, ThemeOption } from "./theme-tokens";

export type ThemeMode = ThemeBaseMode;
export type ThemeScope = "account" | "guest";

export const THEME_KEY = "gw-theme";
export const THEME_ACCOUNT_KEY = "gw-theme-account";
export const THEME_EVENT = "gw-theme-change";
/** Dark canvas: the static <meta name="theme-color"> before any script runs. */
export const DARK_CANVAS = "#0a0b1e";

declare global {
  interface Window {
    __gwThemes?: ThemeConfig;
  }
}

/**
 * Inline <head> script, run before the first paint so the page never flashes the wrong theme. Kept tiny and
 * dependency-free; any storage error falls back to the Default. `cfg` is server data (validated keys, names);
 * "<" is escaped so a theme name can never close the <script> tag.
 */
export function themeInitScript(cfg: ThemeConfig): string {
  const json = JSON.stringify(cfg)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
  return `(function(c){window.__gwThemes=c;var d=document.documentElement,g=null,a=null;try{g=localStorage.getItem("${THEME_KEY}");a=localStorage.getItem("${THEME_ACCOUNT_KEY}");if(g==="system"){localStorage.removeItem("${THEME_KEY}");g=null;}}catch(e){}var s=a!==null?"account":"guest",p=s==="account"?a:g;function f(k){for(var i=0;i<c.t.length;i++)if(c.t[i].k===k)return c.t[i];return null;}var o=(p&&f(p))||f(c.d)||c.t[0];d.setAttribute("data-theme",o.k);d.setAttribute("data-theme-mode",o.m);d.setAttribute("data-theme-pref",p||"default");d.setAttribute("data-theme-scope",s);})(${json});`;
}

/* ------------------------------------------------------------------ */
/* Client helpers (browser only)                                       */
/* ------------------------------------------------------------------ */

export function themeConfig(): ThemeConfig | null {
  return typeof window === "undefined" ? null : (window.__gwThemes ?? null);
}

/** The Published theme a stored choice resolves to: the choice if still Published, else the site Default. */
export function resolveTheme(cfg: ThemeConfig, pref: string | null): ThemeOption {
  const find = (k: string | null) => (k ? cfg.t.find((o) => o.k === k) : undefined);
  return find(pref) ?? find(cfg.d) ?? cfg.t[0];
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // private mode / storage blocked
  }
}
function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // storage blocked — the choice still applies to this page
  }
}

/** Puts a choice on <html> (+ meta theme-color) and tells every switcher on the page. "" / null = Default. */
export function applyTheme(pref: string | null, scope: ThemeScope) {
  const cfg = themeConfig();
  if (!cfg) return;
  const o = resolveTheme(cfg, pref);
  const root = document.documentElement;
  root.setAttribute("data-theme", o.k);
  root.setAttribute("data-theme-mode", o.m);
  root.setAttribute("data-theme-pref", pref || "default");
  root.setAttribute("data-theme-scope", scope);
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", o.c));
  window.dispatchEvent(new Event(THEME_EVENT));
}

/** Current choice as shown in the switcher: "" = Default. */
export function currentThemePref(): { pref: string; scope: ThemeScope } {
  const root = document.documentElement;
  const p = root.getAttribute("data-theme-pref");
  return {
    pref: !p || p === "default" ? "" : p,
    scope: root.getAttribute("data-theme-scope") === "account" ? "account" : "guest",
  };
}

/** Guest choice on this device (also used while signed out). */
export function setGuestTheme(pref: string) {
  write(THEME_KEY, pref || null);
  applyTheme(pref, "guest");
}

/** Signed-in: remember the account's choice on this device so the next page load has no flash. */
export function setAccountTheme(pref: string) {
  write(THEME_ACCOUNT_KEY, pref);
  applyTheme(pref, "account");
}

/** Signed out (logout / expired session): forget the account choice and go back to this device's guest choice. */
export function clearAccountTheme() {
  write(THEME_ACCOUNT_KEY, null);
  applyTheme(read(THEME_KEY), "guest");
}

export function storedAccountTheme(): string | null {
  return read(THEME_ACCOUNT_KEY);
}
