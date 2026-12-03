/**
 * D-28 — theme preference shared by the no-flash script (app/layout.tsx) and the toggle.
 * Stored in localStorage["gw-theme"] as "light" | "dark" | "system". Nothing stored = Dark (the brand default).
 * The resolved theme is written to <html data-theme="light|dark">; CSS tokens in globals.css follow it.
 */
export type ThemePref = "light" | "dark" | "system";
export type ThemeMode = "light" | "dark";

export const THEME_KEY = "gw-theme";
export const THEME_EVENT = "gw-theme-change";
export const THEME_COLORS: Record<ThemeMode, string> = { dark: "#0a0b1e", light: "#f5f5f5" };

/**
 * Runs inline in <head> before the first paint, so the page never flashes the wrong theme.
 * Kept tiny and dependency-free; any storage error falls back to Dark.
 */
export const THEME_INIT_SCRIPT = `(function(){var d=document.documentElement,p="dark",m="dark";try{var s=localStorage.getItem("${THEME_KEY}");if(s==="light"||s==="dark"||s==="system")p=s;}catch(e){}if(p==="system"){try{m=window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";}catch(e){}}else{m=p;}d.setAttribute("data-theme",m);d.setAttribute("data-theme-pref",p);})();`;
