import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Pencil } from "lucide-react";
import { UUID_RE } from "@/lib/admin/guard";
import { getAdminTheme } from "@/lib/data/admin-themes";
import { contrastWarnings } from "@/lib/theme-tokens";
import { AdminPageHeader, AdminShell } from "@/components/admin/ui";
import { ThemePreviewPanel } from "@/components/themes/theme-live-preview";
import { ButtonLink } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Theme Preview" };

/** Preview Mode: any theme (Draft and Disabled too, admins only via RLS) at Desktop or Mobile width. */
export default function ThemePreviewPage({ params }: PageProps<"/admin/themes/[id]/preview">) {
  return (
    <AdminShell>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Preview params={params} />
      </Suspense>
    </AdminShell>
  );
}

async function Preview({ params }: { params: PageProps<"/admin/themes/[id]/preview">["params"] }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const theme = await getAdminTheme(id);
  if (!theme) notFound();
  const warnings = contrastWarnings(theme.tokens);
  return (
    <>
      <AdminPageHeader
        title={`Preview: ${theme.name}`}
        description={
          warnings.length === 0
            ? "Contrast ผ่านทุกคู่สีที่ตรวจ (WCAG AA)"
            : `Contrast อาจไม่พอ ${warnings.length} คู่ — ดูรายละเอียดได้ในหน้าแก้ไข`
        }
        actions={
          <>
            {!theme.isSystem && (
              <ButtonLink href={`/admin/themes/${theme.id}`} variant="outline">
                <Pencil className="size-4" aria-hidden /> แก้ไข
              </ButtonLink>
            )}
            <ButtonLink href="/admin/themes" variant="ghost">
              กลับ
            </ButtonLink>
          </>
        }
      />
      <ThemePreviewPanel
        look={{
          base_mode: theme.baseMode,
          tokens: theme.tokens,
          radius_card: theme.radiusCard,
          radius_btn: theme.radiusBtn,
          shadow_level: theme.shadowLevel,
        }}
      />
    </>
  );
}
