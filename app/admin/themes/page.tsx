import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Eye, Palette, Pencil, Plus } from "lucide-react";
import { getAdminThemes, type AdminTheme } from "@/lib/data/admin-themes";
import { setDefaultThemeAction, setThemeStatusAction } from "@/lib/actions/admin-themes";
import { MAX_THEMES } from "@/lib/theme-tokens";
import { formatThaiDateTime } from "@/lib/utils/format";
import { ActionButton } from "@/components/admin/action-button";
import { DeleteThemeButton, DuplicateThemeButton } from "@/components/admin/theme-admin-actions";
import { AdminPageHeader, AdminShell } from "@/components/admin/ui";
import { ThemePreview } from "@/components/themes/theme-preview";
import { Button, ButtonLink } from "@/components/ui/button";
import { Badge, EmptyState, Skeleton } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Themes" };

const STATUS = {
  published: { label: "Published", tone: "success" },
  draft: { label: "Draft", tone: "warning" },
  disabled: { label: "Disabled", tone: "neutral" },
} as const;

/**
 * Theme Management (D-30, Phase E): at most 5 themes in all (Original Dark included). Every change goes through an
 * admin_* RPC; the stylesheet cache is expired on each change, so members see it at once.
 */
export default function AdminThemesPage() {
  return (
    <AdminShell>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Content />
      </Suspense>
    </AdminShell>
  );
}

async function Content() {
  const data = await getAdminThemes();
  if (!data)
    return <EmptyState icon={Palette} title="โหลดรายการธีมไม่ได้" description="กรุณาลองใหม่อีกครั้งภายหลัง" />;
  const { themes, followDefault } = data;
  const full = themes.length >= MAX_THEMES;
  const published = themes.filter((t) => t.status === "published");

  return (
    <>
      <AdminPageHeader
        title="Themes"
        description={`ใช้ไปแล้ว ${themes.length}/${MAX_THEMES} ธีม · ผู้ใช้ที่ใช้ค่าเริ่มต้นของเว็บไซต์ ${followDefault} คน`}
        actions={
          full ? (
            <Button disabled title="มีธีมครบ 5 ธีมแล้ว ลบธีมเดิมก่อนสร้างใหม่">
              <Plus className="size-4" aria-hidden /> สร้างธีมใหม่ (ครบ {MAX_THEMES} แล้ว)
            </Button>
          ) : (
            <ButtonLink href="/admin/themes/new">
              <Plus className="size-4" aria-hidden /> สร้างธีมใหม่
            </ButtonLink>
          )
        }
      />
      <p className="text-sm text-ink-soft">
        ธีมใหม่เริ่มเป็น Draft (สมาชิกยังไม่เห็น) · Publish เพื่อให้สมาชิกเลือกได้ · ธีม Default คือธีมที่ผู้ใช้เห็นเมื่อยังไม่เคยเลือกธีม ·
        Original Dark เป็นธีมระบบ แก้ไขไม่ได้ ใช้ Duplicate เพื่อสร้างธีมมืดแบบใหม่
      </p>
      <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {themes.map((t) => (
          <ThemeCard
            key={t.id}
            theme={t}
            full={full}
            targets={published.filter((p) => p.id !== t.id).map((p) => ({ id: p.id, name: p.name }))}
          />
        ))}
      </ul>
    </>
  );
}

function ThemeCard({
  theme: t,
  full,
  targets,
}: {
  theme: AdminTheme;
  full: boolean;
  targets: { id: string; name: string }[];
}) {
  const status = STATUS[t.status];
  return (
    <li className="flex flex-col overflow-hidden rounded-card border border-card-border bg-card">
      <Link href={`/admin/themes/${t.id}/preview`} aria-label={`ดูตัวอย่าง ${t.name}`}>
        <ThemePreview look={t} />
      </Link>
      <div className="flex flex-1 flex-col gap-3 border-t border-card-border p-4">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-base font-semibold">{t.name}</h2>
            <Badge tone={status.tone}>{status.label}</Badge>
            {t.isDefault && <Badge tone="info">Default</Badge>}
            {t.isSystem && <Badge tone="neutral">ธีมระบบ</Badge>}
            <Badge tone="neutral">{t.baseMode === "dark" ? "โทนมืด" : "โทนสว่าง"}</Badge>
          </div>
          <code className="font-mono text-xs text-ink-muted">{t.key}</code>
          {t.description && <p className="text-sm text-ink-soft">{t.description}</p>}
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-ink-muted">ผู้ใช้ที่เลือก</dt>
          <dd>{t.users} คน</dd>
          <dt className="text-ink-muted">สร้างเมื่อ</dt>
          <dd>{formatThaiDateTime(t.createdAt)}</dd>
          <dt className="text-ink-muted">แก้ไขล่าสุด</dt>
          <dd>{formatThaiDateTime(t.updatedAt)}</dd>
        </dl>
        <div className="mt-auto flex flex-wrap gap-1">
          <ButtonLink href={`/admin/themes/${t.id}/preview`} size="sm" variant="ghost">
            <Eye className="size-4" aria-hidden /> Preview
          </ButtonLink>
          {!t.isSystem && (
            <ButtonLink href={`/admin/themes/${t.id}`} size="sm" variant="outline">
              <Pencil className="size-4" aria-hidden /> แก้ไข
            </ButtonLink>
          )}
          <DuplicateThemeButton id={t.id} name={t.name} disabled={full} />
          {!t.isSystem && t.status !== "published" && (
            <ActionButton
              label="Publish"
              variant="primary"
              confirm={{
                title: `เผยแพร่ “${t.name}”?`,
                description: "สมาชิกและผู้เยี่ยมชมจะเลือกใช้ธีมนี้ได้ทันที",
                confirmLabel: "Publish",
              }}
              run={async () => {
                "use server";
                return setThemeStatusAction(t.id, "published");
              }}
            />
          )}
          {!t.isSystem && t.status === "published" && !t.isDefault && (
            <ActionButton
              label="Disable"
              confirm={{
                title: `ปิดธีม “${t.name}”?`,
                description:
                  t.users > 0
                    ? `ผู้ใช้ ${t.users} คนที่เลือกธีมนี้จะเห็นธีม Default แทน ระบบยังจำตัวเลือกไว้ เมื่อเผยแพร่อีกครั้งจะกลับมาใช้ธีมนี้`
                    : "สมาชิกจะเลือกธีมนี้ไม่ได้จนกว่าจะเผยแพร่อีกครั้ง",
                confirmLabel: "Disable",
              }}
              run={async () => {
                "use server";
                return setThemeStatusAction(t.id, "disabled");
              }}
            />
          )}
          {t.status === "published" && !t.isDefault && (
            <ActionButton
              label="ตั้งเป็น Default"
              confirm={{
                title: `ตั้ง “${t.name}” เป็นธีม Default?`,
                description: "ผู้ใช้ที่ยังไม่เคยเลือกธีม และผู้ที่เลือก “ค่าเริ่มต้นของเว็บไซต์” จะเห็นธีมนี้ ผู้ที่เลือกธีมเองแล้วไม่เปลี่ยน",
                confirmLabel: "ตั้งเป็น Default",
              }}
              run={async () => {
                "use server";
                return setDefaultThemeAction(t.id);
              }}
            />
          )}
          {!t.isSystem && !t.isDefault && (
            <DeleteThemeButton id={t.id} name={t.name} users={t.users} targets={targets} />
          )}
        </div>
      </div>
    </li>
  );
}
