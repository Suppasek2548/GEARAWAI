"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { Camera, CheckCircle2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { setAvatarUrlAction, updateProfileAction, type ProfileFormState } from "@/lib/actions/member";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { MemberAvatar } from "./member-avatar";
import { useFocusFirstError } from "@/hooks/use-focus-first-error";

const MIME = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 2 * 1024 * 1024;

type Profile = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  address: string | null;
  avatarUrl: string | null;
};

export type SavedAddressOption = { id: string; label: string; text: string };

/**
 * S14-F02 — only full_name, phone, address, avatar_url are writable by members (column GRANT, R-01).
 * The address can be filled from a saved shipping address (/dashboard/addresses) and still edited by hand.
 */
export function ProfileForm({
  profile,
  savedAddresses,
}: {
  profile: Profile;
  /** the user's own saved shipping addresses (D-24); undefined = no picker */
  savedAddresses?: SavedAddressOption[];
}) {
  const [state, action, saving] = useActionState<ProfileFormState, FormData>(updateProfileAction, {
    status: "idle",
  });
  // controlled so a picked saved address shows immediately (and survives the form reset after saving)
  const [address, setAddress] = useState(profile.address ?? "");
  const picked = savedAddresses?.find((a) => a.text === address)?.id ?? "";
  const [avatar, setAvatar] = useState(profile.avatarUrl);
  const [uploading, startUpload] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const fe = state.fieldErrors ?? {};
  const formRef = useFocusFirstError(state);

  const ownPath = (url: string | null) => {
    const marker = `/storage/v1/object/public/avatars/`;
    const i = url?.indexOf(marker) ?? -1;
    return url && i >= 0 ? url.slice(i + marker.length) : null;
  };

  const upload = (file: File) =>
    startUpload(async () => {
      if (!MIME.includes(file.type)) return void toast.error("รองรับเฉพาะไฟล์ JPG, PNG หรือ WebP");
      if (file.size > MAX_BYTES) return void toast.error("ไฟล์ต้องมีขนาดไม่เกิน 2 MB");
      const supabase = createClient();
      const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      // New file name each time so browsers/CDN never show a cached old picture
      const path = `${profile.id}/avatar-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from("avatars").upload(path, file, { contentType: file.type });
      if (error) return void toast.error("อัปโหลดรูปไม่สำเร็จ กรุณาลองใหม่");
      const url = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
      const res = await setAvatarUrlAction(url);
      if (!res.ok) {
        await supabase.storage.from("avatars").remove([path]);
        return void toast.error(res.message);
      }
      const old = ownPath(avatar);
      if (old) await supabase.storage.from("avatars").remove([old]); // tidy up the previous picture
      setAvatar(url);
      toast.success(res.message);
    });

  const removeAvatar = () =>
    startUpload(async () => {
      const res = await setAvatarUrlAction(null);
      if (!res.ok) return void toast.error(res.message);
      const old = ownPath(avatar);
      if (old) await createClient().storage.from("avatars").remove([old]);
      setAvatar(null);
      toast.success(res.message);
    });

  return (
    <div className="flex flex-col gap-6 rounded-card border border-line bg-surface p-6">
      <div className="flex flex-wrap items-center gap-4">
        <MemberAvatar name={profile.fullName} url={avatar} />
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" loading={uploading} onClick={() => fileRef.current?.click()}>
              {!uploading && <Camera className="size-4" aria-hidden />}
              เปลี่ยนรูปโปรไฟล์
            </Button>
            {avatar && (
              <Button variant="ghost" onClick={removeAvatar} disabled={uploading} aria-label="ลบรูปโปรไฟล์">
                <Trash2 className="size-4" aria-hidden />
              </Button>
            )}
          </div>
          <p className="text-xs text-ink-muted">JPG / PNG / WebP ไม่เกิน 2 MB</p>
          <input
            ref={fileRef}
            type="file"
            accept={MIME.join(",")}
            className="sr-only"
            tabIndex={-1}
            aria-label="เลือกไฟล์รูปโปรไฟล์"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) upload(f);
            }}
          />
        </div>
      </div>

      <form ref={formRef} action={action} noValidate className="flex flex-col gap-4">
        {state.status === "success" && (
          <p role="status" className="flex items-center gap-2 text-sm text-success">
            <CheckCircle2 className="size-4" aria-hidden /> {state.message}
          </p>
        )}
        {state.status === "error" && state.message && (
          <p role="alert" className="text-sm text-danger">
            {state.message}
          </p>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          <Field id="fullName" label="ชื่อ-นามสกุล" error={fe.fullName} required>
            <Input
              id="fullName"
              name="fullName"
              defaultValue={profile.fullName}
              maxLength={100}
              invalid={Boolean(fe.fullName)}
            />
          </Field>
          <Field id="email" label="อีเมล" hint="เปลี่ยนอีเมลไม่ได้">
            <Input id="email" value={profile.email} readOnly disabled />
          </Field>
          <Field id="phone" label="เบอร์โทร" error={fe.phone}>
            <Input
              id="phone"
              name="phone"
              type="tel"
              defaultValue={profile.phone ?? ""}
              maxLength={15}
              invalid={Boolean(fe.phone)}
            />
          </Field>
        </div>
        {savedAddresses && (
          <Field
            id="savedAddress"
            label="เลือกจากที่อยู่สำหรับจัดส่งที่บันทึกไว้"
            hint={savedAddresses.length ? "เลือกแล้วระบบจะเติมช่องที่อยู่ด้านล่างให้ แก้ไขต่อได้ก่อนกดบันทึก" : undefined}
          >
            {savedAddresses.length ? (
              <Select
                id="savedAddress"
                value={picked}
                onChange={(e) => {
                  const a = savedAddresses.find((x) => x.id === e.target.value);
                  if (a) setAddress(a.text);
                }}
              >
                <option value="" disabled>
                  — เลือกที่อยู่ ({savedAddresses.length} รายการ) —
                </option>
                {savedAddresses.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </Select>
            ) : (
              <p className="text-sm text-ink-soft">
                ยังไม่มีที่อยู่ที่บันทึกไว้ —{" "}
                <Link href="/dashboard/addresses/new" className="text-brand-accent hover:underline">
                  เพิ่มที่อยู่สำหรับจัดส่ง
                </Link>
              </p>
            )}
          </Field>
        )}
        <Field id="address" label="ที่อยู่ (ใช้เติมอัตโนมัติตอน Checkout)" error={fe.address}>
          <Textarea
            id="address"
            name="address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            maxLength={500}
            className="min-h-28"
            invalid={Boolean(fe.address)}
          />
        </Field>
        <Button type="submit" size="lg" loading={saving} className="self-start sm:w-40">
          บันทึกข้อมูล
        </Button>
      </form>
    </div>
  );
}
