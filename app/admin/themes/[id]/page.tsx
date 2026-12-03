import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Eye, Lock } from "lucide-react";
import { UUID_RE } from "@/lib/admin/guard";
import { getAdminTheme, getAdminThemes, type AdminTheme } from "@/lib/data/admin-themes";
import { MAX_THEMES } from "@/lib/theme-tokens";
import { ThemeEditor, type EditorLook } from "@/components/admin/theme-editor";
import { DuplicateThemeButton } from "@/components/admin/theme-admin-actions";
import { AdminPageHeader, AdminShell } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { Badge, EmptyState, Skeleton } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Theme Editor" };

const lookOf = (t: AdminTheme): EditorLook => ({
  name: t.name,
  description: t.description ?? "",
  baseMode: t.baseMode,
  tokens: t.tokens,
  radiusCard: t.radiusCard,
  radiusBtn: t.radiusBtn,
  shadowLevel: t.shadowLevel,
});

/** /admin/themes/new (optionally ?from=<theme id>) creates a Draft; /admin/themes/<id> edits a non-system theme. */
export default function ThemeEditorPage({ params, searchParams }: PageProps<"/admin/themes/[id]">) {
  return (
    <AdminShell>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Editor params={params} searchParams={searchParams} />
      </Suspense>
    </AdminShell>
  );
}

async function Editor({
  params,
  searchParams,
}: {
  params: PageProps<"/admin/themes/[id]">["params"];
  searchParams: PageProps<"/admin/themes/[id]">["searchParams"];
}) {
  const { id } = await params;
  if (id === "new") {
    const [data, sp] = await Promise.all([getAdminThemes(), searchParams]);
    if (!data) notFound();
    if (data.themes.length >= MAX_THEMES)
      return (
        <EmptyState
          icon={Lock}
          title={`มีธีมครบ ${MAX_THEMES} ธีมแล้ว`}
          description="ลบธีมที่ไม่ใช้ก่อน จึงจะสร้างธีมใหม่ได้"
          action={<ButtonLink href="/admin/themes">กลับไปหน้า Themes</ButtonLink>}
        />
      );
    const from = typeof sp.from === "string" ? sp.from : "";
    const start =
      data.themes.find((t) => t.id === from) ?? data.themes.find((t) => t.key === "light") ?? data.themes[0];
    return (
      <>
        <AdminPageHeader
          title="สร้างธีมใหม่"
          description="ธีมใหม่จะบันทึกเป็น Draft สมาชิกยังไม่เห็นจนกว่าจะ Publish จากหน้า Themes"
        />
        <ThemeEditor
          mode="create"
          templateId={start.id}
          initial={{ ...lookOf(start), name: "", description: "" }}
          templates={data.themes.map((t) => ({ id: t.id, name: t.name, look: lookOf(t) }))}
        />
      </>
    );
  }

  if (!UUID_RE.test(id)) notFound();
  const [theme, all] = await Promise.all([getAdminTheme(id), getAdminThemes()]);
  if (!theme) notFound();

  if (theme.isSystem)
    return (
      <EmptyState
        icon={Lock}
        title={`${theme.name} เป็นธีมระบบ`}
        description="ธีมระบบแก้ไข ปิด หรือลบไม่ได้ เพื่อให้หน้าตาเดิมของเว็บไซต์คงอยู่เสมอ ใช้ Duplicate เพื่อสร้างธีมใหม่จากธีมนี้"
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <ButtonLink href={`/admin/themes/${theme.id}/preview`} variant="ghost">
              <Eye className="size-4" aria-hidden /> Preview
            </ButtonLink>
            <DuplicateThemeButton
              id={theme.id}
              name={theme.name}
              disabled={(all?.themes.length ?? MAX_THEMES) >= MAX_THEMES}
            />
          </div>
        }
      />
    );

  return (
    <>
      <AdminPageHeader
        title={`แก้ไข: ${theme.name}`}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <Badge
              tone={
                theme.status === "published" ? "success" : theme.status === "draft" ? "warning" : "neutral"
              }
            >
              {theme.status === "published" ? "Published" : theme.status === "draft" ? "Draft" : "Disabled"}
            </Badge>
            {theme.isDefault && <Badge tone="info">Default</Badge>}
            เปลี่ยนสถานะได้จากหน้า Themes
          </span>
        }
      />
      <ThemeEditor
        key={theme.updatedAt}
        mode="edit"
        id={theme.id}
        themeKey={theme.key}
        initial={lookOf(theme)}
        published={theme.status === "published"}
        isDefault={theme.isDefault}
        users={theme.users}
        followDefault={all?.followDefault ?? 0}
      />
    </>
  );
}
