import type { Metadata } from "next";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser, isActiveAdmin } from "@/lib/auth/dal";
import { thTodayISO } from "@/lib/utils/format";
import { formatAddressLines } from "@/lib/utils/address";
import { getMyAddresses } from "@/lib/data/member";
import { ProfileForm } from "@/components/dashboard/profile-form";
import { BirthDateForm } from "@/components/dashboard/birth-date-form";
import { Skeleton } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Profile" };

/** S14-F02 profile + S11-F01 birth date. */
export default function ProfilePage() {
  return (
    <>
      <h1 className="font-display text-3xl font-bold">Profile</h1>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <ProfileContent />
      </Suspense>
    </>
  );
}

async function ProfileContent() {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const [{ data: p }, { addresses }] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, email, phone, address, avatar_url, birth_date, birth_date_change_count")
      .eq("id", user.id)
      .single(),
    getMyAddresses(), // the member's own saved shipping addresses (D-24)
  ]);
  if (!p) return null;
  // One-click fill for the profile address (used by checkout autofill) from a saved address
  const savedAddresses = addresses.map((a) => ({
    id: a.id,
    label: `${a.full_name} — ${a.address_line}, ${a.province} ${a.postal_code}`,
    text: formatAddressLines(a).join("\n"),
  }));

  return (
    <>
      <ProfileForm
        profile={{
          id: user.id,
          fullName: p.full_name,
          email: p.email,
          phone: p.phone,
          address: p.address,
          avatarUrl: p.avatar_url,
        }}
        // admins have no Addresses menu (D-24), so they get no picker
        savedAddresses={isActiveAdmin(user) ? undefined : savedAddresses}
      />
      <BirthDateForm birthDate={p.birth_date} changeCount={p.birth_date_change_count} today={thTodayISO()} />
    </>
  );
}
