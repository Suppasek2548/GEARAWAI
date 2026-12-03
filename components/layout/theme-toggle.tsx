"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { THEME_COLORS, THEME_EVENT, THEME_KEY, type ThemeMode, type ThemePref } from "@/lib/theme";

const OPTIONS: { pref: ThemePref; label: string; icon: LucideIcon }[] = [
  { pref: "light", label: "Light", icon: Sun },
  { pref: "dark", label: "Dark", icon: Moon },
  { pref: "system", label: "System", icon: Monitor },
];

function systemMode(): ThemeMode {
  try {
    return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  } catch {
    return "dark";
  }
}

/** Resolve + write the theme on <html>, remember it, and tell every other toggle on the page. */
function applyTheme(pref: ThemePref, persist: boolean) {
  const mode = pref === "system" ? systemMode() : pref;
  const root = document.documentElement;
  root.setAttribute("data-theme", mode);
  root.setAttribute("data-theme-pref", pref);
  document
    .querySelectorAll('meta[name="theme-color"]')
    .forEach((m) => m.setAttribute("content", THEME_COLORS[mode]));
  if (persist) {
    try {
      localStorage.setItem(THEME_KEY, pref);
    } catch {
      // private mode / storage blocked — the choice still applies to this page
    }
    window.dispatchEvent(new CustomEvent<ThemePref>(THEME_EVENT, { detail: pref }));
  }
}

function useThemePref() {
  const [pref, setPref] = useState<ThemePref>("dark");

  useEffect(() => {
    const read = () => {
      const p = document.documentElement.getAttribute("data-theme-pref");
      setPref(p === "light" || p === "system" ? p : "dark");
    };
    read();
    applyTheme((document.documentElement.getAttribute("data-theme-pref") as ThemePref) || "dark", false); // sync theme-color meta
    const onChange = () => read();
    window.addEventListener(THEME_EVENT, onChange);
    // "System": follow Windows / the browser when it switches between light and dark
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const onSystem = () => {
      if (document.documentElement.getAttribute("data-theme-pref") === "system") applyTheme("system", false);
    };
    mq.addEventListener("change", onSystem);
    return () => {
      window.removeEventListener(THEME_EVENT, onChange);
      mq.removeEventListener("change", onSystem);
    };
  }, []);

  return [pref, (p: ThemePref) => applyTheme(p, true)] as const;
}

/**
 * Light / Dark / System switch (D-28). `variant="menu"`: icon button + small menu for the header bars.
 * `variant="inline"`: three labelled buttons for the mobile drawer.
 */
export function ThemeToggle({
  variant = "menu",
  className,
}: {
  variant?: "menu" | "inline";
  className?: string;
}) {
  const [pref, choose] = useThemePref();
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

  const current = OPTIONS.find((o) => o.pref === pref) ?? OPTIONS[1];

  if (variant === "inline") {
    return (
      <div data-theme-toggle className={cn("flex flex-col gap-2", className)}>
        <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase">ธีม</p>
        <div
          role="radiogroup"
          aria-label="เลือกธีม"
          className="grid grid-cols-3 gap-1 rounded-btn border border-line p-1"
        >
          {OPTIONS.map(({ pref: p, label, icon: Icon }) => (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={pref === p}
              onClick={() => choose(p)}
              className={cn(
                "inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-btn text-sm transition-colors",
                pref === p
                  ? "bg-elevated font-semibold text-ink"
                  : "text-ink-soft hover:bg-elevated hover:text-ink",
              )}
            >
              <Icon className="size-4" aria-hidden />
              {label}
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
        aria-label={`ธีม: ${current.label}`}
        title={`ธีม: ${current.label}`}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex size-11 cursor-pointer items-center justify-center rounded-btn text-ink hover:bg-elevated"
      >
        {/* all three icons render; CSS shows the one matching <html data-theme-pref>, so it is right before hydration */}
        {OPTIONS.map(({ pref: p, icon: Icon }) => (
          <Icon key={p} data-theme-icon={p} className="size-5" aria-hidden />
        ))}
      </button>
      {open && (
        <div
          role="menu"
          aria-label="เลือกธีม"
          className="absolute top-full right-0 z-50 mt-2 w-40 rounded-card border border-line bg-dropdown p-1.5 shadow-xl"
        >
          {OPTIONS.map(({ pref: p, label, icon: Icon }) => (
            <button
              key={p}
              type="button"
              role="menuitemradio"
              aria-checked={pref === p}
              onClick={() => {
                choose(p);
                setOpen(false);
              }}
              className={cn(
                "flex w-full cursor-pointer items-center gap-2.5 rounded-btn px-3 py-2 text-sm transition-colors hover:bg-elevated",
                pref === p ? "font-semibold text-ink" : "text-ink-soft",
              )}
            >
              <Icon className="size-4" aria-hidden />
              <span className="flex-1 text-left">{label}</span>
              {pref === p && <Check className="size-4 text-link" aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
