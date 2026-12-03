"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Copy, Trash2 } from "lucide-react";
import { deleteThemeAction, duplicateThemeAction } from "@/lib/actions/admin-themes";
import { THEME_KEY_RE } from "@/lib/theme-tokens";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, Input, Select } from "@/components/ui/field";

/** Copies a theme (Original Dark included) into a new Draft, then opens it in the editor. */
export function DuplicateThemeButton({
  id,
  name,
  disabled,
}: {
  id: string;
  name: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState(`${name} (สำเนา)`.slice(0, 60));
  const [key, setKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const keyOk = THEME_KEY_RE.test(key) && key !== "system";

  const run = () =>
    start(async () => {
      if (!newName.trim()) return setError("กรุณาตั้งชื่อธีม");
      if (!keyOk) return setError("รหัสธีมใช้ได้เฉพาะ a–z, 0–9 และขีด (-) ไม่ขึ้นต้นหรือลงท้ายด้วยขีด");
      const res = await duplicateThemeAction(id, key, newName);
      if (!res.ok) return setError(res.message);
      toast.success(res.message);
      setOpen(false);
      router.push(`/admin/themes/${res.id}`);
    });

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        disabled={disabled}
        title={disabled ? "มีธีมครบ 5 ธีมแล้ว" : undefined}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        <Copy className="size-4" aria-hidden /> Duplicate
      </Button>
      <ConfirmDialog
        open={open}
        title={`คัดลอก “${name}”`}
        confirmLabel="คัดลอกเป็น Draft"
        loading={pending}
        onCancel={() => setOpen(false)}
        onConfirm={run}
        description={
          <div className="flex flex-col gap-3">
            <p className="text-sm">สี ความโค้ง และเงาจะถูกคัดลอกไปยังธีมใหม่ในสถานะ Draft</p>
            <Field id={`dup-name-${id}`} label="ชื่อธีมใหม่" required>
              <Input
                id={`dup-name-${id}`}
                value={newName}
                maxLength={60}
                onChange={(e) => setNewName(e.target.value)}
              />
            </Field>
            <Field
              id={`dup-key-${id}`}
              label="รหัสธีม (Key)"
              required
              hint="a–z, 0–9 และขีด (-) เช่น midnight-blue"
            >
              <Input
                id={`dup-key-${id}`}
                value={key}
                maxLength={40}
                className="font-mono"
                onChange={(e) => setKey(e.target.value.trim().toLowerCase())}
              />
            </Field>
            {error && (
              <p role="alert" className="text-sm text-danger">
                {error}
              </p>
            )}
          </div>
        }
      />
    </>
  );
}

/**
 * Deletes a theme. Users who chose it are moved in the same transaction (admin_delete_theme): to the site
 * Default, or to another Published theme picked here — never left pointing at nothing.
 */
export function DeleteThemeButton({
  id,
  name,
  users,
  targets,
}: {
  id: string;
  name: string;
  users: number;
  targets: { id: string; name: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [moveTo, setMoveTo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const run = () =>
    start(async () => {
      const res = await deleteThemeAction(id, moveTo);
      if (!res.ok) return setError(res.message);
      toast.success(res.message);
      setOpen(false);
    });

  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        className="text-danger hover:text-danger"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        <Trash2 className="size-4" aria-hidden /> ลบ
      </Button>
      <ConfirmDialog
        open={open}
        danger
        title={`ลบธีม “${name}”?`}
        confirmLabel="ลบธีม"
        loading={pending}
        onCancel={() => setOpen(false)}
        onConfirm={run}
        description={
          <div className="flex flex-col gap-3 text-sm">
            <p>ลบแล้วกู้คืนไม่ได้</p>
            {users > 0 ? (
              <Field id={`move-${id}`} label={`ผู้ใช้ ${users} คนที่เลือกธีมนี้ จะย้ายไปใช้`}>
                <Select id={`move-${id}`} value={moveTo} onChange={(e) => setMoveTo(e.target.value)}>
                  <option value="">ค่าเริ่มต้นของเว็บไซต์ (Default)</option>
                  {targets.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </Select>
              </Field>
            ) : (
              <p>ยังไม่มีผู้ใช้เลือกธีมนี้</p>
            )}
            {error && (
              <p role="alert" className="text-danger">
                {error}
              </p>
            )}
          </div>
        }
      />
    </>
  );
}
