import { getThemeAssets } from "@/lib/data/themes";
import { themeInitScript } from "@/lib/theme";

/**
 * <head> part of the Theme Engine (D-30): the Published themes' CSS + the no-flash script that picks the theme
 * before first paint. Cached (tag "themes"), so it is part of every page's static shell.
 */
export async function ThemeHead() {
  const { css, config } = await getThemeAssets();
  return (
    <>
      {css && <style id="gw-themes" dangerouslySetInnerHTML={{ __html: css }} />}
      <script dangerouslySetInnerHTML={{ __html: themeInitScript(config) }} />
    </>
  );
}
