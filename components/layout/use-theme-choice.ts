"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  THEME_EVENT,
  currentThemePref,
  setAccountTheme,
  setGuestTheme,
  themeConfig,
  type ThemeScope,
} from "@/lib/theme";
import type { ThemeConfig } from "@/lib/theme-tokens";
import { setMyThemeAction } from "@/lib/actions/themes";

export type ThemeChoiceState = { cfg: ThemeConfig | null; pref: string; scope: ThemeScope };

/**
 * Published themes + the current choice, kept in step with <html> (every switcher, the Theme page, ThemeSync).
 * choose(""): follow the site Default. Guests: saved on this device. Signed in: applied at once, saved to the
 * account through set_my_theme, rolled back with a toast on error. `signedIn` forces the account path on pages
 * that require a session (ThemeSync may not have marked <html> yet on a first visit from a new device).
 */
export function useThemeChoice({ signedIn = false }: { signedIn?: boolean } = {}) {
  const [state, setState] = useState<ThemeChoiceState>({ cfg: null, pref: "", scope: "guest" });
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const read = () => setState({ cfg: themeConfig(), ...currentThemePref() });
    read();
    window.addEventListener(THEME_EVENT, read);
    return () => window.removeEventListener(THEME_EVENT, read);
  }, []);

  const choose = (pref: string) => {
    const { pref: before, scope } = currentThemePref();
    if (scope === "guest" && !signedIn) return setGuestTheme(pref);
    setAccountTheme(pref);
    startTransition(async () => {
      const res = await setMyThemeAction(pref);
      if (!res.ok) {
        setAccountTheme(before);
        toast.error(res.message);
      }
    });
  };

  return { ...state, choose, pending };
}
