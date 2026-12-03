import type { ThemeShadowLevel, ThemeTokens } from "@/lib/theme-tokens";

export type PreviewLook = {
  tokens: ThemeTokens;
  radiusCard: number;
  radiusBtn: number;
  shadowLevel: ThemeShadowLevel;
};

const PREVIEW_SHADOW: Record<ThemeShadowLevel, string> = {
  none: "none",
  sm: "0 1px 2px rgb(0 0 0 / 0.08), 0 2px 6px rgb(0 0 0 / 0.08)",
  md: "0 2px 4px rgb(0 0 0 / 0.1), 0 4px 12px rgb(0 0 0 / 0.12)",
  lg: "0 3px 6px rgb(0 0 0 / 0.12), 0 8px 20px rgb(0 0 0 / 0.16)",
};

/**
 * A small page drawn with the theme's own colours (inline styles from validated #rrggbb tokens), so every card
 * shows its theme whatever theme the page itself is in. Decorative: the name and badges carry the meaning.
 */
export function ThemePreview({ look }: { look: PreviewLook }) {
  const t = look.tokens;
  const r = Math.round(look.radiusCard / 2);
  const b = Math.round(look.radiusBtn / 2);
  return (
    <div aria-hidden className="flex h-36 flex-col overflow-hidden" style={{ background: t.canvas }}>
      <div
        className="flex h-6 items-center justify-between px-3"
        style={{ background: t.surface, borderBottom: `1px solid ${t.line}` }}
      >
        <span className="h-1.5 w-10 rounded-full" style={{ background: t.ink }} />
        <span className="h-1.5 w-6 rounded-full" style={{ background: t.highlight }} />
      </div>
      <div className="flex flex-1 gap-2 p-3">
        {[0, 1].map((i) => (
          <div
            key={i}
            className="flex flex-1 flex-col gap-1.5 p-2"
            style={{
              background: t.card,
              border: `1px solid ${t["card-border"]}`,
              borderRadius: r,
              boxShadow: PREVIEW_SHADOW[look.shadowLevel],
            }}
          >
            <span className="h-8" style={{ background: t.elevated, borderRadius: Math.max(r - 2, 0) }} />
            <span className="h-1.5 w-4/5 rounded-full" style={{ background: t.ink }} />
            <span className="h-1.5 w-1/2 rounded-full" style={{ background: t["ink-muted"] }} />
            <div className="mt-auto flex items-center justify-between">
              <span className="h-1.5 w-8 rounded-full" style={{ background: t.highlight }} />
              <span
                className="h-3.5 w-9"
                style={{ background: i === 0 ? t.action : t["btn-secondary"], borderRadius: b }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
