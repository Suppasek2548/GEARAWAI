import "server-only";
import { createClient } from "@/lib/supabase/server";
import {
  isRenderableTheme,
  type ThemeBaseMode,
  type ThemeShadowLevel,
  type ThemeStatus,
  type ThemeTokens,
} from "@/lib/theme-tokens";

export type AdminTheme = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  baseMode: ThemeBaseMode;
  tokens: ThemeTokens;
  radiusCard: number;
  radiusBtn: number;
  shadowLevel: ThemeShadowLevel;
  status: ThemeStatus;
  isDefault: boolean;
  isSystem: boolean;
  createdAt: string;
  updatedAt: string;
  users: number;
};

const COLUMNS =
  "id, key, name, description, base_mode, tokens, radius_card, radius_btn, shadow_level, status, is_default, is_system, created_at, updated_at";

type Row = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  base_mode: string;
  tokens: unknown;
  radius_card: number;
  radius_btn: number;
  shadow_level: string;
  status: ThemeStatus;
  is_default: boolean;
  is_system: boolean;
  created_at: string;
  updated_at: string;
};

function toAdminTheme(r: Row & { tokens: ThemeTokens; base_mode: ThemeBaseMode }, users: number): AdminTheme {
  return {
    id: r.id,
    key: r.key,
    name: r.name,
    description: r.description,
    baseMode: r.base_mode,
    tokens: r.tokens,
    radiusCard: r.radius_card,
    radiusBtn: r.radius_btn,
    shadowLevel: r.shadow_level as ThemeShadowLevel,
    status: r.status,
    isDefault: r.is_default,
    isSystem: r.is_system,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    users,
  };
}

/**
 * Every theme (Draft and Disabled too — RLS shows those to admins only) with how many users chose each, plus how
 * many users follow the site Default. Callers sit behind the admin layout guard; admin_theme_usage() checks again.
 */
export async function getAdminThemes(): Promise<{ themes: AdminTheme[]; followDefault: number } | null> {
  const supabase = await createClient();
  const [{ data, error }, usage] = await Promise.all([
    supabase.from("themes").select(COLUMNS).order("created_at"),
    supabase.rpc("admin_theme_usage"),
  ]);
  if (error || !data) return null;
  const counts = new Map<string | null, number>((usage.data ?? []).map((u) => [u.theme_id, Number(u.users)]));
  const themes = data
    .filter(isRenderableTheme)
    .sort((a, b) => Number(b.is_system) - Number(a.is_system) || a.created_at.localeCompare(b.created_at))
    .map((r) => toAdminTheme(r, counts.get(r.id) ?? 0));
  return { themes, followDefault: counts.get(null) ?? 0 };
}

export async function getAdminTheme(id: string): Promise<AdminTheme | null> {
  const supabase = await createClient();
  const [{ data }, usage] = await Promise.all([
    supabase.from("themes").select(COLUMNS).eq("id", id).maybeSingle(),
    supabase.rpc("admin_theme_usage"),
  ]);
  if (!data || !isRenderableTheme(data)) return null;
  const users = Number((usage.data ?? []).find((u) => u.theme_id === id)?.users ?? 0);
  return toAdminTheme(data, users);
}
