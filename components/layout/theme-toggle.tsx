"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Check, Palette } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils/cn";
import {
  THEME_EVENT,
  currentThemePref,
  resolveTheme,
  setAccountTheme,
  setGuestTheme,
  themeConfig,
  type ThemeScope,
} from "@/lib/theme";
import type { ThemeConfig } from "@/lib/theme-tokens";
import { setMyThemeAction } from "@/lib/actions/themes";

type State = { cfg: ThemeConfig | null; pref: string; scope: ThemeScope };

/** Published themes + the current choice, kept in step with <html> (other switchers, ThemeSync). */
function useThemeChoice() {
  const [state, setState] = useState<State>({ cfg: null, pref: "", scope: "guest" });
  const [, startTransition] = useTransition();

  useEffect(() => {
    const read = () => setState({ cfg: themeConfig(), ...currentThemePref() });
    read();
    window.addEventListener(THEME_EVENT, read);
    return () => window.removeEventListener(THEME_EVENT, read);
  }, []);

  /** "" = follow the site Default. Signed in: applied at once, saved to the account, rolled back on error. */
  const choose = (pref: string) => {
    const { pref: before, scope } = currentThemePref();
    if (scope === "guest") return setGuestTheme(pref);
    setAccountTheme(pref);
    startTransition(async () => {
      const res = await setMyThemeAction(pref);
      if (!res.ok) {
        setAccountTheme(before);
        toast.error(res.message);
      }
    });
  };

  return [state, choose] as const;
}

function Swatch({ canvas, accent }: { canvas: string; accent: string }) {
  return (
    <span
      aria-hidden
      className="relative inline-block size-5 shrink-0 rounded-full border border-line"
      style={{ background: canvas }}
    >
      <span className="absolute right-0 bottom-0 size-2.5 rounded-full" style={{ background: accent }} />
    </span>
  );
}

type Item = { pref: string; label: string; hint?: string; canvas: string; accent: string };

function items(cfg: ThemeConfig): Item[] {
  const def = resolveTheme(cfg, null);
  return [
    { pref: "", label: "ค่าเริ่มต้นของเว็บไซต์", hint: `ตอนนี้: ${def.n}`, canvas: def.c, accent: def.a },
    ...cfg.t.map((o) => ({ pref: o.k, label: o.n, canvas: o.c, accent: o.a })),
  ];
}

/**
 * Theme switcher (D-30): the Published themes and "site default". Guests: saved on this device only.
 * Signed in: saved to the account (set_my_theme), so it follows the user to other devices.
 * `variant="menu"`: icon button + menu for the header bars. `variant="inline"`: a list for the mobile drawer.
 */
export function ThemeToggle({
  variant = "menu",
  className,
}: {
  variant?: "menu" | "inline";
  className?: string;
}) {
  const [{ cfg, pref }, choose] = useThemeChoice();
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const list = cfg ? items(cfg) : [];
  // a saved theme that is no longer Published shows as "site default", which is what the page displays
  const active = list.some((i) => i.pref === pref) ? pref : "";
  const currentName = cfg ? resolveTheme(cfg, pref || null).n : "";

  if (variant === "inline") {
    return (
      <div data-theme-toggle className={cn("flex flex-col gap-2", className)}>
        <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase">ธีม</p>
        <div
          role="radiogroup"
          aria-label="เลือกธีม"
          className="flex flex-col gap-1 rounded-btn border border-line p-1"
        >
          {list.map((i) => (
            <button
              key={i.pref || "default"}
              type="button"
              role="radio"
              aria-checked={active === i.pref}
              onClick={() => choose(i.pref)}
              className={cn(
                "flex min-h-10 cursor-pointer items-center gap-2.5 rounded-btn px-3 py-1.5 text-left text-sm transition-colors",
                active === i.pref
                  ? "bg-elevated font-semibold text-ink"
                  : "text-ink-soft hover:bg-elevated hover:text-ink",
              )}
            >
              <Swatch canvas={i.canvas} accent={i.accent} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate">{i.label}</span>
                {i.hint && <span className="truncate text-xs font-normal text-ink-muted">{i.hint}</span>}
              </span>
              {active === i.pref && <Check className="size-4 text-link" aria-hidden />}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div data-theme-toggle ref={boxRef} className={cn("relative", className)}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={currentName ? `ธีม: ${currentName}` : "ธีม"}
        title={currentName ? `ธีม: ${currentName}` : "ธีม"}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex size-11 cursor-pointer items-center justify-center rounded-btn text-ink hover:bg-elevated"
      >
        <Palette className="size-5" aria-hidden />
      </button>
      {open && (
        <div
          role="menu"
          aria-label="เลือกธีม"
          className="absolute top-full right-0 z-50 mt-2 w-64 rounded-card border border-line bg-dropdown p-1.5 shadow-xl"
        >
          {list.map((i) => (
            <button
              key={i.pref || "default"}
              type="button"
              role="menuitemradio"
              aria-checked={active === i.pref}
              onClick={() => {
                choose(i.pref);
                setOpen(false);
              }}
              className={cn(
                "flex w-full cursor-pointer items-center gap-2.5 rounded-btn px-3 py-2 text-left text-sm transition-colors hover:bg-elevated",
                active === i.pref ? "font-semibold text-ink" : "text-ink-soft",
              )}
            >
              <Swatch canvas={i.canvas} accent={i.accent} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate">{i.label}</span>
                {i.hint && <span className="truncate text-xs font-normal text-ink-muted">{i.hint}</span>}
              </span>
              {active === i.pref && <Check className="size-4 text-link" aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
