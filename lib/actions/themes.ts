"use server";

import { createClient } from "@/lib/supabase/server";
import { toThaiError } from "@/lib/errors";
import { THEME_KEY_RE } from "@/lib/theme-tokens";

export type SetThemeResult = { ok: true } | { ok: false; message: string };

/**
 * Saves the signed-in user's own theme (D-30). key "" = follow the site Default.
 * Only the caller's row can change: set_my_theme() has no user parameter, checks the session and active account,
 * and accepts Published themes only. The key → id lookup goes through RLS (Published only for members).
 */
export async function setMyThemeAction(key: string): Promise<SetThemeResult> {
  if (typeof key !== "string" || (key !== "" && !THEME_KEY_RE.test(key))) {
    return { ok: false, message: toThaiError("THEME_NOT_AVAILABLE") };
  }
  const supabase = await createClient();
  let themeId: string | null = null;
  if (key) {
    const { data, error } = await supabase
      .from("themes")
      .select("id")
      .eq("key", key)
      .eq("status", "published")
      .maybeSingle();
    if (error) return { ok: false, message: toThaiError(error) };
    if (!data) return { ok: false, message: toThaiError("THEME_NOT_AVAILABLE") };
    themeId = data.id;
  }
  const { error } = await supabase.rpc("set_my_theme", { p_theme_id: themeId });
  return error ? { ok: false, message: toThaiError(error) } : { ok: true };
}
