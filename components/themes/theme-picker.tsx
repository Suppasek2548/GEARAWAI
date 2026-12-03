"use client";

import { Check, Loader2, RotateCcw } from "lucide-react";
import type { PublishedTheme } from "@/lib/data/themes";
import { cn } from "@/lib/utils/cn";
import { Badge } from "@/components/ui/misc";
import { useThemeChoice } from "@/components/layout/use-theme-choice";
import { ThemePreview } from "@/components/themes/theme-preview";

/**
 * Member / Admin Theme page (D-30). Choosing applies at once and is saved to the account (set_my_theme), so it
 * follows the user to every device. "Site default" stores no theme and follows whatever the Admin sets.
 */
export function ThemePicker({ themes }: { themes: PublishedTheme[] }) {
  const { cfg, pref, choose, pending } = useThemeChoice({ signedIn: true });
  const def = themes.find((t) => t.isDefault) ?? themes[0];
  // not hydrated yet → nothing marked; a saved theme that is not Published any more → shows as "site default"
  const ready = cfg !== null;
  const selected = themes.some((t) => t.key === pref) ? pref : "";

  return (
    <div className="flex flex-col gap-6" aria-busy={pending || undefined}>
      <section
        aria-labelledby="theme-default"
        className={cn(
          "flex flex-col gap-3 rounded-card border bg-card p-5 sm:flex-row sm:items-center",
          ready && selected === "" ? "border-highlight-bg" : "border-card-border",
        )}
      >
        <div className="flex flex-1 flex-col gap-1">
          <h2
            id="theme-default"
            className="flex flex-wrap items-center gap-2 font-display text-lg font-semibold"
          >
            ค่าเริ่มต้นของเว็บไซต์
            {ready && selected === "" && <Badge tone="success">กำลังใช้</Badge>}
          </h2>
          <p className="text-sm text-ink-soft">
            ใช้ธีมที่ร้านตั้งไว้{def ? ` (ตอนนี้คือ ${def.name})` : ""} — ถ้าร้านเปลี่ยนธีมเริ่มต้น หน้าเว็บของคุณจะเปลี่ยนตาม
          </p>
        </div>
        <button
          type="button"
          disabled={!ready || selected === "" || pending}
          onClick={() => choose("")}
          className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-btn border border-line px-4 text-sm font-semibold text-ink hover:bg-elevated disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RotateCcw className="size-4" aria-hidden />
          ใช้ค่าเริ่มต้นของเว็บไซต์
        </button>
      </section>

      <ul aria-label="ธีมที่เลือกได้" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {themes.map((t) => {
          const isSelected = ready && selected === t.key;
          return (
            <li
              key={t.key}
              className={cn(
                "flex flex-col overflow-hidden rounded-card border bg-card",
                isSelected ? "border-highlight-bg ring-2 ring-highlight-bg" : "border-card-border",
              )}
            >
              <ThemePreview look={t} />
              <div className="flex flex-1 flex-col gap-2 border-t border-card-border p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-base font-semibold">{t.name}</h3>
                  {t.isDefault && <Badge tone="info">Default</Badge>}
                  {isSelected && <Badge tone="success">กำลังใช้</Badge>}
                  <Badge tone="neutral">{t.baseMode === "dark" ? "โทนมืด" : "โทนสว่าง"}</Badge>
                </div>
                {t.description && <p className="text-sm text-ink-soft">{t.description}</p>}
                <button
                  type="button"
                  disabled={!ready || isSelected || pending}
                  aria-pressed={isSelected}
                  onClick={() => choose(t.key)}
                  className={cn(
                    "mt-auto inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-btn px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed",
                    isSelected
                      ? "bg-elevated text-ink-soft"
                      : "bg-action text-on-action hover:bg-action-hover hover:shadow-action-hover disabled:opacity-50",
                  )}
                >
                  {isSelected ? (
                    <>
                      <Check className="size-4" aria-hidden /> ใช้อยู่
                    </>
                  ) : pending ? (
                    <>
                      <Loader2 className="size-4 animate-spin" aria-hidden /> กำลังบันทึก…
                    </>
                  ) : (
                    "ใช้ธีมนี้"
                  )}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-ink-muted">
        ธีมจะบันทึกไว้ในบัญชีของคุณ และใช้กับทุกอุปกรณ์ที่เข้าสู่ระบบ · ธีมสร้างและแก้ไขได้โดยผู้ดูแลร้านเท่านั้น
      </p>
    </div>
  );
}
