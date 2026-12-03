import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import {
  buildThemeAssets,
  FALLBACK_THEME_CONFIG,
  isRenderableTheme,
  type ThemeBaseMode,
  type ThemeConfig,
  type ThemeShadowLevel,
  type ThemeTokens,
} from "@/lib/theme-tokens";
import type { Database } from "@/types/database.types";

/** Cache tag for the Published themes stylesheet; Admin theme actions call updateTag(THEMES_TAG) (Phase E). */
export const THEMES_TAG = "themes";

/** Cookie-less anon client: usable inside "use cache" (no request data), RLS = Published themes only. */
function anonClient() {
  const { url, anonKey } = getSupabaseEnv();
  return createSupabaseClient<Database>(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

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
    const { data, error } = await anonClient()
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

export type PublishedTheme = {
  key: string;
  name: string;
  description: string | null;
  baseMode: ThemeBaseMode;
  tokens: ThemeTokens;
  radiusCard: number;
  radiusBtn: number;
  shadowLevel: ThemeShadowLevel;
  isDefault: boolean;
};

/** Published themes with their colours, for the member Theme page previews (Default first, then by name). */
export async function getPublishedThemes(): Promise<PublishedTheme[]> {
  "use cache";
  cacheTag(THEMES_TAG);
  const { data, error } = await anonClient()
    .from("themes")
    .select(
      "key, name, description, base_mode, tokens, radius_card, radius_btn, shadow_level, is_default, is_system",
    )
    .eq("status", "published");
  if (error || !data) {
    cacheLife("minutes");
    return [];
  }
  cacheLife("max");
  return data
    .filter(isRenderableTheme)
    .sort((a, b) => Number(b.is_default) - Number(a.is_default) || a.name.localeCompare(b.name, "th"))
    .map((r) => ({
      key: r.key,
      name: r.name,
      description: r.description,
      baseMode: r.base_mode,
      tokens: r.tokens,
      radiusCard: r.radius_card,
      radiusBtn: r.radius_btn,
      shadowLevel: r.shadow_level as ThemeShadowLevel,
      isDefault: r.is_default,
    }));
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
