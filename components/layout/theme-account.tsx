import { getCurrentUser } from "@/lib/auth/dal";
import { getMyThemeKey } from "@/lib/data/themes";
import { ThemeSync } from "./theme-sync";

/** Reads the session (so it streams behind <Suspense> in the root layout) and hands the saved theme to ThemeSync. */
export async function ThemeAccount() {
  const user = await getCurrentUser();
  return <ThemeSync account={user ? await getMyThemeKey() : null} />;
}
