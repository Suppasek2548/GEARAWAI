import type { Metadata } from "next";
import { Palette } from "lucide-react";
import { getPublishedThemes } from "@/lib/data/themes";
import { EmptyState } from "@/components/ui/misc";
import { ThemePicker } from "@/components/themes/theme-picker";

export const metadata: Metadata = { title: "Theme" };

/**
 * Theme page (D-30) for members and admins (D-26): Published themes only. Members can only choose — themes are
 * created, edited and published by the Admin (Phase E), and there is no member API for that.
 */
export default async function AppearancePage() {
  const themes = await getPublishedThemes();
  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-3xl font-bold">Theme</h1>
        <p className="text-ink-soft">เลือกธีมสีของหน้าเว็บที่คุณชอบ</p>
      </div>
      {themes.length === 0 ? (
        <EmptyState
          icon={Palette}
          title="โหลดรายการธีมไม่ได้"
          description="กรุณาลองใหม่ภายหลัง ระหว่างนี้หน้าเว็บจะใช้ธีมเริ่มต้นของร้าน"
        />
      ) : (
        <ThemePicker themes={themes} />
      )}
    </>
  );
}
