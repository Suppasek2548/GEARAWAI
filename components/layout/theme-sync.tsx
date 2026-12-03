"use client";

import { useEffect } from "react";
import {
  applyTheme,
  clearAccountTheme,
  currentThemePref,
  setAccountTheme,
  storedAccountTheme,
} from "@/lib/theme";

/**
 * Keeps the theme in step with the session (D-30):
 *  - signed in  → the account's saved choice wins ("" = follow the site Default), copied to this device so the
 *                 next page load is already right;
 *  - signed out → the account copy is removed and this device's guest choice comes back.
 * `account` is the saved key from the database, or null when nobody is signed in.
 */
export function ThemeSync({ account }: { account: string | null }) {
  useEffect(() => {
    const { pref, scope } = currentThemePref();
    if (account === null) {
      if (scope === "account" || storedAccountTheme() !== null) clearAccountTheme();
      return;
    }
    if (storedAccountTheme() !== account) setAccountTheme(account);
    else if (scope !== "account" || pref !== account) applyTheme(account, "account");
  }, [account]);

  return null;
}
