"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, RotateCcw, Save } from "lucide-react";
import {
  contrastWarnings,
  THEME_KEY_RE,
  THEME_RADIUS_MAX,
  THEME_RADIUS_MIN,
  THEME_SHADOW_LEVELS,
  THEME_TOKEN_GROUPS,
  THEME_TOKEN_KEYS,
  type ThemeBaseMode,
  type ThemeShadowLevel,
  type ThemeTokenKey,
  type ThemeTokens,
} from "@/lib/theme-tokens";
import { createThemeAction, updateThemeAction } from "@/lib/actions/admin-themes";
import { cn } from "@/lib/utils/cn";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, Input, Select, Textarea, controlClasses } from "@/components/ui/field";
import { ThemePreviewPanel } from "@/components/themes/theme-live-preview";

export type EditorLook = {
  name: string;
  description: string;
  baseMode: ThemeBaseMode;
  tokens: ThemeTokens;
  radiusCard: number;
  radiusBtn: number;
  shadowLevel: ThemeShadowLevel;
};

export type EditorTemplate = { id: string; name: string; look: EditorLook };

const HEX_RE = /^#[0-9a-f]{6}$/i;
const SHADOW_LABEL: Record<ThemeShadowLevel, string> = {
  none: "ไม่มีเงา (None)",
  sm: "เล็ก (Small)",
  md: "กลาง (Medium)",
  lg: "ใหญ่ (Large)",
};

/** Same look, ignoring surrounding spaces in the texts and key order in tokens. */
function sameLook(a: EditorLook, b: EditorLook) {
  return (
    a.name.trim() === b.name.trim() &&
    a.description.trim() === b.description.trim() &&
    a.baseMode === b.baseMode &&
    a.radiusCard === b.radiusCard &&
    a.radiusBtn === b.radiusBtn &&
    a.shadowLevel === b.shadowLevel &&
    THEME_TOKEN_KEYS.every((k) => a.tokens[k] === b.tokens[k])
  );
}

type Props =
  | { mode: "create"; initial: EditorLook; templates: EditorTemplate[]; templateId: string }
  | {
      mode: "edit";
      id: string;
      themeKey: string;
      initial: EditorLook;
      published: boolean;
      isDefault: boolean;
      users: number;
      followDefault: number;
    };

/**
 * Theme Editor (D-30, Phase E): every contract colour (picker + HEX), radius, shadow and base mode, with a live
 * preview of the unsaved values and contrast warnings. New themes are saved as Draft; editing a Published
 * theme changes it for its users on save. The RPCs re-check everything on the server.
 */
export function ThemeEditor(props: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [base, setBase] = useState<EditorLook>(props.initial); // what "Reset" goes back to
  const [look, setLook] = useState<EditorLook>(props.initial);
  const [hex, setHex] = useState<Record<ThemeTokenKey, string>>(props.initial.tokens);
  const [key, setKey] = useState("");
  const [keyTouched, setKeyTouched] = useState(false);
  const [nameTouched, setNameTouched] = useState(props.mode === "edit");
  const [templateId, setTemplateId] = useState(props.mode === "create" ? props.templateId : "");

  const invalid = THEME_TOKEN_KEYS.filter((k) => !HEX_RE.test(hex[k]));
  const tokens = useMemo(
    () =>
      Object.fromEntries(
        THEME_TOKEN_KEYS.map((k) => [k, HEX_RE.test(hex[k]) ? hex[k].toLowerCase() : base.tokens[k]]),
      ) as ThemeTokens,
    [hex, base.tokens],
  );
  const warnings = contrastWarnings(tokens);
  const dirty =
    !sameLook({ ...look, tokens }, base) || invalid.length > 0 || (props.mode === "create" && key !== "");
  const keyValid = props.mode === "edit" || (THEME_KEY_RE.test(key) && key !== "system");
  const nameValid = look.name.trim().length > 0 && look.name.trim().length <= 60;
  const canSave =
    !pending && invalid.length === 0 && nameValid && keyValid && (props.mode === "create" || dirty);

  // leaving with unsaved changes asks first (browser dialog)
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const setToken = (k: ThemeTokenKey, v: string) => setHex((h) => ({ ...h, [k]: v }));
  const resetAll = () => {
    setLook(base);
    setHex(base.tokens);
  };
  const applyTemplate = (id: string) => {
    if (props.mode !== "create") return;
    const t = props.templates.find((x) => x.id === id);
    if (!t) return;
    setTemplateId(id);
    const next = { ...t.look, name: look.name, description: look.description };
    setBase(next);
    setLook(next);
    setHex(t.look.tokens);
  };

  const save = () =>
    start(async () => {
      const input = {
        name: look.name,
        description: look.description,
        baseMode: look.baseMode,
        tokens,
        radiusCard: look.radiusCard,
        radiusBtn: look.radiusBtn,
        shadowLevel: look.shadowLevel,
      };
      if (props.mode === "create") {
        const res = await createThemeAction(key, input);
        if (!res.ok) return void toast.error(res.message);
        toast.success(res.message);
        router.replace(`/admin/themes/${res.id}`);
      } else {
        const res = await updateThemeAction(props.id, input);
        if (!res.ok) return void toast.error(res.message);
        toast.success(res.message);
      }
    });

  const live = props.mode === "edit" && props.published;
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="flex min-w-0 flex-col gap-5">
        {live && (
          <p
            role="note"
            className="rounded-card border border-warning/40 bg-warning/10 p-3 text-sm text-warning"
          >
            ธีมนี้เผยแพร่อยู่ เมื่อบันทึก ผู้ใช้ที่เลือกธีมนี้ ({props.users} คน)
            {props.isDefault ? ` และผู้ใช้ที่ใช้ค่าเริ่มต้นของเว็บไซต์ (${props.followDefault} คน)` : ""} จะเห็นสีใหม่ทันที
          </p>
        )}

        <section className="flex flex-col gap-4 rounded-card border border-card-border bg-card p-5">
          <h2 className="font-display text-lg font-semibold">ข้อมูลธีม</h2>
          {props.mode === "create" && (
            <Field id="theme-template" label="เริ่มจากธีม" hint="คัดลอกสี ความโค้ง และเงาของธีมที่เลือกมาเป็นจุดเริ่มต้น">
              <Select id="theme-template" value={templateId} onChange={(e) => applyTemplate(e.target.value)}>
                {props.templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <Field
            id="theme-name"
            label="ชื่อธีม"
            required
            error={nameValid || !nameTouched ? undefined : "กรุณาตั้งชื่อธีม (ไม่เกิน 60 ตัวอักษร)"}
          >
            <Input
              id="theme-name"
              value={look.name}
              maxLength={60}
              invalid={!nameValid && nameTouched}
              onBlur={() => setNameTouched(true)}
              onChange={(e) => {
                const name = e.target.value;
                setNameTouched(true);
                setLook((l) => ({ ...l, name }));
                if (props.mode === "create" && !keyTouched) {
                  const slug = name
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/^-+|-+$/g, "")
                    .slice(0, 40)
                    .replace(/-+$/, "");
                  setKey(slug);
                }
              }}
            />
          </Field>
          {props.mode === "create" ? (
            <Field
              id="theme-key"
              label="รหัสธีม (Key)"
              required
              error={key === "" || keyValid ? undefined : "ใช้ได้เฉพาะ a–z, 0–9 และขีด (-) ไม่ขึ้นต้นหรือลงท้ายด้วยขีด"}
              hint="ใช้อ้างอิงธีมในระบบ ตั้งครั้งเดียว เปลี่ยนภายหลังไม่ได้ เช่น ocean-blue"
            >
              <Input
                id="theme-key"
                value={key}
                maxLength={40}
                invalid={key !== "" && !keyValid}
                className="font-mono"
                onChange={(e) => {
                  setKeyTouched(true);
                  setKey(e.target.value.toLowerCase());
                }}
              />
            </Field>
          ) : (
            <p className="text-sm text-ink-soft">
              รหัสธีม: <code className="font-mono text-ink">{props.themeKey}</code> (เปลี่ยนไม่ได้)
            </p>
          )}
          <Field id="theme-desc" label="คำอธิบาย" hint={`${look.description.length}/200`}>
            <Textarea
              id="theme-desc"
              value={look.description}
              maxLength={200}
              className="min-h-20"
              onChange={(e) => setLook((l) => ({ ...l, description: e.target.value }))}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="theme-mode" label="โทนของธีม" hint="ใช้กับแถบเลื่อน ช่องกรอก และ Toast ของเบราว์เซอร์">
              <Select
                id="theme-mode"
                value={look.baseMode}
                onChange={(e) => setLook((l) => ({ ...l, baseMode: e.target.value as ThemeBaseMode }))}
              >
                <option value="light">โทนสว่าง (Light)</option>
                <option value="dark">โทนมืด (Dark)</option>
              </Select>
            </Field>
            <Field id="theme-shadow" label="เงาการ์ด">
              <Select
                id="theme-shadow"
                value={look.shadowLevel}
                onChange={(e) => setLook((l) => ({ ...l, shadowLevel: e.target.value as ThemeShadowLevel }))}
              >
                {THEME_SHADOW_LEVELS.map((s) => (
                  <option key={s} value={s}>
                    {SHADOW_LABEL[s]}
                  </option>
                ))}
              </Select>
            </Field>
            {(
              [
                ["radiusCard", "ความโค้งของการ์ด"],
                ["radiusBtn", "ความโค้งของปุ่ม"],
              ] as const
            ).map(([field, label]) => (
              <Field key={field} id={`theme-${field}`} label={`${label}: ${look[field]} px`}>
                <input
                  id={`theme-${field}`}
                  type="range"
                  min={THEME_RADIUS_MIN}
                  max={THEME_RADIUS_MAX}
                  step={1}
                  value={look[field]}
                  onChange={(e) => setLook((l) => ({ ...l, [field]: Number(e.target.value) }))}
                  className="h-10 w-full cursor-pointer accent-[var(--color-action)]"
                />
              </Field>
            ))}
          </div>
        </section>

        {THEME_TOKEN_GROUPS.map((g) => (
          <fieldset
            key={g.title}
            // min-w-0: a fieldset defaults to min-width: min-content and would widen the page on phones
            className="flex min-w-0 flex-col gap-3 rounded-card border border-card-border bg-card p-5"
          >
            <legend className="sr-only">{g.title}</legend>
            <h2 aria-hidden className="font-display text-lg font-semibold">
              {g.title}
            </h2>
            {g.tokens.map(({ key: k, label }) => {
              const bad = !HEX_RE.test(hex[k]);
              const changed = tokens[k] !== base.tokens[k] || bad;
              return (
                <div key={k} className="flex flex-col gap-1">
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      aria-label={`เลือกสี ${label}`}
                      value={tokens[k]}
                      onChange={(e) => setToken(k, e.target.value)}
                      className="h-10 w-12 shrink-0 cursor-pointer rounded-btn border border-line bg-transparent p-0.5"
                    />
                    <label htmlFor={`tok-${k}`} className="flex min-w-0 flex-1 flex-col">
                      <span className="text-sm">{label}</span>
                      <span className="truncate font-mono text-xs text-ink-muted">--color-{k}</span>
                    </label>
                    <input
                      id={`tok-${k}`}
                      value={hex[k]}
                      maxLength={7}
                      spellCheck={false}
                      autoComplete="off"
                      aria-invalid={bad || undefined}
                      aria-describedby={bad ? `tok-${k}-error` : undefined}
                      onChange={(e) => {
                        const v = e.target.value.trim();
                        setToken(k, v.startsWith("#") || v === "" ? v : `#${v}`);
                      }}
                      className={cn(controlClasses, "h-10 w-28 shrink-0 px-2 font-mono text-sm")}
                    />
                    <button
                      type="button"
                      title="คืนค่าเดิม"
                      aria-label={`คืนค่าเดิมของ ${label}`}
                      disabled={!changed}
                      onClick={() => setToken(k, base.tokens[k])}
                      className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-btn text-ink-soft hover:bg-elevated hover:text-ink disabled:cursor-default disabled:opacity-30"
                    >
                      <RotateCcw className="size-4" aria-hidden />
                    </button>
                  </div>
                  {bad && (
                    <p id={`tok-${k}-error`} role="alert" className="text-sm text-danger">
                      รูปแบบสีต้องเป็น #RRGGBB เช่น #1F06AC
                    </p>
                  )}
                </div>
              );
            })}
          </fieldset>
        ))}

        <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center gap-2 border-t border-line bg-canvas/95 px-1 py-3 backdrop-blur">
          <Button onClick={save} loading={pending} disabled={!canSave}>
            <Save className="size-4" aria-hidden />
            {props.mode === "create" ? "บันทึกเป็น Draft" : "บันทึก"}
          </Button>
          <Button variant="ghost" onClick={resetAll} disabled={pending || !dirty}>
            <RotateCcw className="size-4" aria-hidden /> Reset ทั้งธีม
          </Button>
          <ButtonLink href="/admin/themes" variant="ghost">
            กลับ
          </ButtonLink>
          {invalid.length > 0 && (
            <span role="status" className="text-sm text-danger">
              มีค่าสีไม่ถูกต้อง {invalid.length} รายการ
            </span>
          )}
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-4 xl:sticky xl:top-20 xl:self-start">
        <h2 className="font-display text-lg font-semibold">ตัวอย่าง (ยังไม่บันทึก)</h2>
        <ThemePreviewPanel
          look={{
            base_mode: look.baseMode,
            tokens,
            radius_card: look.radiusCard,
            radius_btn: look.radiusBtn,
            shadow_level: look.shadowLevel,
          }}
        />
        <ContrastReport warnings={warnings} />
      </div>
    </div>
  );
}

function ContrastReport({ warnings }: { warnings: ReturnType<typeof contrastWarnings> }) {
  if (warnings.length === 0)
    return (
      <p className="flex items-center gap-2 rounded-card border border-success/40 bg-success/10 p-3 text-sm text-success">
        <CheckCircle2 className="size-4 shrink-0" aria-hidden /> Contrast ผ่านทุกคู่สีที่ตรวจ (WCAG AA)
      </p>
    );
  return (
    <div className="flex flex-col gap-2 rounded-card border border-warning/40 bg-warning/10 p-3 text-sm">
      <p className="flex items-center gap-2 font-semibold text-warning">
        <AlertTriangle className="size-4 shrink-0" aria-hidden /> Contrast อาจไม่พอ {warnings.length} คู่ (บันทึกได้
        แต่อาจอ่านยาก)
      </p>
      <ul className="flex flex-col gap-1 text-ink-soft">
        {warnings.map((w) => (
          <li key={`${w.fg}-${w.bg}`} className="flex flex-wrap justify-between gap-x-3">
            <span>{w.label}</span>
            <span className="font-mono text-ink">
              {w.ratio.toFixed(2)}:1 <span className="text-ink-muted">(ควร ≥ {w.min})</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
