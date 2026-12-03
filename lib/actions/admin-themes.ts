"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { adminOrDenied, UUID_RE } from "@/lib/admin/guard";
import { toThaiError } from "@/lib/errors";
import { THEMES_TAG } from "@/lib/data/themes";
import {
  isValidThemeTokens,
  THEME_KEY_RE,
  THEME_RADIUS_MAX,
  THEME_RADIUS_MIN,
  THEME_SHADOW_LEVELS,
  type ThemeTokens,
} from "@/lib/theme-tokens";

/*
 * Admin Theme actions (D-30, Phase E). These checks only give friendly messages early: the database is the real
 * guard — every admin_* RPC starts with _assert_admin(), validates tokens / radius / shadow itself, holds the
 * 5-theme limit under an advisory lock and keeps exactly one Default inside one transaction.
 */

type Result = { ok: true; message: string } | { ok: false; message: string };
type IdResult = { ok: true; message: string; id: string } | { ok: false; message: string };

const radius = z.number().int().min(THEME_RADIUS_MIN).max(THEME_RADIUS_MAX);
const lookSchema = z.object({
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(200),
  baseMode: z.enum(["dark", "light"]),
  tokens: z.record(z.string(), z.string()),
  radiusCard: radius,
  radiusBtn: radius,
  shadowLevel: z.enum(THEME_SHADOW_LEVELS),
});
export type ThemeInput = z.input<typeof lookSchema>;

const keySchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(THEME_KEY_RE)
  .refine((k) => k !== "system");
const nameSchema = z.string().trim().min(1).max(60);

/** Exactly the contract keys, lowercase #rrggbb — anything else is refused before the RPC (and by it). */
function cleanTokens(raw: Record<string, string>) {
  const tokens = Object.fromEntries(
    Object.entries(raw).map(([k, v]) => [k, typeof v === "string" ? v.trim().toLowerCase() : v]),
  );
  return isValidThemeTokens(tokens) ? tokens : null;
}

function parseLook(
  input: unknown,
):
  | { error: string; look: null }
  | { error: null; look: z.output<typeof lookSchema> & { tokens: ThemeTokens } } {
  const parsed = lookSchema.safeParse(input);
  if (!parsed.success) return { error: toThaiError("THEME_INVALID_INPUT"), look: null };
  const tokens = cleanTokens(parsed.data.tokens);
  if (!tokens) return { error: toThaiError("THEME_INVALID_TOKENS"), look: null };
  return { error: null, look: { ...parsed.data, tokens } };
}

/** The themes stylesheet sits in every page's static shell: expire it now so the change shows at once. */
function themesChanged() {
  updateTag(THEMES_TAG);
  refresh();
}

export async function createThemeAction(key: string, input: ThemeInput): Promise<IdResult> {
  const { denied } = await adminOrDenied();
  if (denied) return { ok: false, message: denied.message };
  const k = keySchema.safeParse(key);
  if (!k.success) return { ok: false, message: "รหัสธีมใช้ได้เฉพาะ a–z, 0–9 และขีด (-) ยาว 1–40 ตัว" };
  const p = parseLook(input);
  if (p.look === null) return { ok: false, message: p.error };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_create_theme", {
    p_key: k.data,
    p_name: p.look.name,
    p_description: p.look.description,
    p_base_mode: p.look.baseMode,
    p_tokens: p.look.tokens,
    p_radius_card: p.look.radiusCard,
    p_radius_btn: p.look.radiusBtn,
    p_shadow_level: p.look.shadowLevel,
  });
  if (error || !data) return { ok: false, message: toThaiError(error) };
  themesChanged();
  return { ok: true, message: "สร้างธีมแล้ว (สถานะ Draft)", id: data };
}

export async function updateThemeAction(id: string, input: ThemeInput): Promise<Result> {
  const { denied } = await adminOrDenied();
  if (denied) return { ok: false, message: denied.message };
  if (!UUID_RE.test(id)) return { ok: false, message: toThaiError("THEME_NOT_FOUND") };
  const p = parseLook(input);
  if (p.look === null) return { ok: false, message: p.error };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_update_theme", {
    p_id: id,
    p_name: p.look.name,
    p_description: p.look.description,
    p_base_mode: p.look.baseMode,
    p_tokens: p.look.tokens,
    p_radius_card: p.look.radiusCard,
    p_radius_btn: p.look.radiusBtn,
    p_shadow_level: p.look.shadowLevel,
  });
  if (error) return { ok: false, message: toThaiError(error) };
  themesChanged();
  return { ok: true, message: "บันทึกธีมแล้ว" };
}

export async function duplicateThemeAction(sourceId: string, key: string, name: string): Promise<IdResult> {
  const { denied } = await adminOrDenied();
  if (denied) return { ok: false, message: denied.message };
  if (!UUID_RE.test(sourceId)) return { ok: false, message: toThaiError("THEME_NOT_FOUND") };
  const k = keySchema.safeParse(key);
  if (!k.success) return { ok: false, message: "รหัสธีมใช้ได้เฉพาะ a–z, 0–9 และขีด (-) ยาว 1–40 ตัว" };
  const n = nameSchema.safeParse(name);
  if (!n.success) return { ok: false, message: "กรุณาตั้งชื่อธีม (ไม่เกิน 60 ตัวอักษร)" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_duplicate_theme", {
    p_source_id: sourceId,
    p_key: k.data,
    p_name: n.data,
  });
  if (error || !data) return { ok: false, message: toThaiError(error) };
  themesChanged();
  return { ok: true, message: "คัดลอกธีมแล้ว (สถานะ Draft)", id: data };
}

const STATUS_DONE = { published: "เผยแพร่ธีมแล้ว", draft: "ย้ายกลับเป็น Draft แล้ว", disabled: "ปิดธีมแล้ว" };

export async function setThemeStatusAction(id: string, status: string): Promise<Result> {
  const { denied } = await adminOrDenied();
  if (denied) return { ok: false, message: denied.message };
  if (!UUID_RE.test(id)) return { ok: false, message: toThaiError("THEME_NOT_FOUND") };
  if (status !== "published" && status !== "draft" && status !== "disabled")
    return { ok: false, message: toThaiError("THEME_INVALID_STATUS") };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_set_theme_status", { p_id: id, p_status: status });
  if (error) return { ok: false, message: toThaiError(error) };
  themesChanged();
  const users = data ?? 0;
  const note =
    status !== "published" && users > 0
      ? ` — ผู้ใช้ ${users} คนที่เลือกธีมนี้จะเห็นธีม Default แทนจนกว่าจะเผยแพร่อีกครั้ง`
      : "";
  return { ok: true, message: STATUS_DONE[status] + note };
}

export async function setDefaultThemeAction(id: string): Promise<Result> {
  const { denied } = await adminOrDenied();
  if (denied) return { ok: false, message: denied.message };
  if (!UUID_RE.test(id)) return { ok: false, message: toThaiError("THEME_NOT_FOUND") };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_default_theme", { p_id: id });
  if (error) return { ok: false, message: toThaiError(error) };
  themesChanged();
  return { ok: true, message: "ตั้งเป็นธีม Default ของเว็บไซต์แล้ว" };
}

/** moveTo "" = users who chose this theme follow the site Default again; otherwise a Published theme id. */
export async function deleteThemeAction(id: string, moveTo: string): Promise<Result> {
  const { denied } = await adminOrDenied();
  if (denied) return { ok: false, message: denied.message };
  if (!UUID_RE.test(id)) return { ok: false, message: toThaiError("THEME_NOT_FOUND") };
  if (moveTo !== "" && !UUID_RE.test(moveTo))
    return { ok: false, message: toThaiError("THEME_MOVE_TARGET_INVALID") };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_delete_theme", {
    p_id: id,
    ...(moveTo ? { p_move_to: moveTo } : {}),
  });
  if (error) return { ok: false, message: toThaiError(error) };
  themesChanged();
  const moved = data ?? 0;
  return {
    ok: true,
    message: moved > 0 ? `ลบธีมแล้ว — ย้ายผู้ใช้ ${moved} คนไปยังธีมใหม่แล้ว` : "ลบธีมแล้ว",
  };
}
