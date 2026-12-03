"use client";

import { useEffect, useState } from "react";
import { Toaster } from "sonner";
import type { ThemeMode } from "@/lib/theme";

/** Toast colours follow the theme's base mode, <html data-theme-mode> (D-28 / D-30); Dark until set otherwise. */
export function ThemedToaster() {
  const [mode, setMode] = useState<ThemeMode>("dark");

  useEffect(() => {
    const root = document.documentElement;
    const read = () => setMode(root.getAttribute("data-theme-mode") === "light" ? "light" : "dark");
    read();
    const observer = new MutationObserver(read);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme-mode"] });
    return () => observer.disconnect();
  }, []);

  return (
    <Toaster theme={mode} position="top-right" duration={4000} visibleToasts={3} richColors closeButton />
  );
}
