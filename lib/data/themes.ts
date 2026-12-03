import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { buildThemeAssets, FALLBACK_THEME_CONFIG, type ThemeConfig } from "@/lib/theme-tokens";
import type { Database } from "@/types/database.types";

/** Cache tag for the Published themes stylesheet; Admin theme actions call updateTag(THEMES_TAG) (Phase E). */
export const THEMES_TAG = "themes";

/**
 * CSS + config for every Published theme, shared by every page (it sits in the root layout's static shell).
 * Read with the anon key and no cookies, so RLS returns Published themes only — the same for every visitor.
 * If the database cannot be read, Original Dark and Premium Minimal Light still work from globals.css, and the
 * short cache life makes the next request try again.
 */
export async function getThemeAssets(): Promise<{ css: string; config: ThemeConfig }> {
  "use cache";
  cacheTag(THEMES_TAG);
  try {
    const { url, anonKey } = getSupabaseEnv();
    const supabase = createSupabaseClient<Database>(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data, error } = await supabase
      .from("themes")
      .select("key, name, base_mode, tokens, radius_card, radius_btn, shadow_level, is_default, is_system")
      .eq("status", "published");
    if (error || !data) throw error ?? new Error("no data");
    cacheLife("max");
    return buildThemeAssets(data);
  } catch {
    cacheLife("minutes");
    return { css: "", config: FALLBACK_THEME_CONFIG };
  }
}

/**
 * The signed-in user's saved theme key, or "" = follow the site Default (no row, theme_id null, or the chosen
 * theme is not visible any more). RLS returns only the caller's own row.
 */
export async function getMyThemeKey(): Promise<string> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("user_theme_preferences")
    .select("theme_id, themes(key, status)")
    .maybeSingle();
  const theme = data?.themes;
  return theme && theme.status === "published" ? theme.key : "";
}
