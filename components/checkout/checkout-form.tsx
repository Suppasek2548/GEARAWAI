"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { AlertCircle, Ticket, X } from "lucide-react";
import { placeOrderAction, validateCouponAction, type PlaceOrderState } from "@/lib/actions/checkout";
import type { CartLine, MemberAddress } from "@/lib/data/member";
import { formatTHB } from "@/lib/utils/format";
import { formatAddressLines } from "@/lib/utils/address";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { ProductImage } from "@/components/products/product-image";
import { useFocusFirstError } from "@/hooks/use-focus-first-error";

type Props = {
  lines: CartLine[];
  subtotal: number;
  shipping: { flatFee: number; freeMin: number };
  profile: { fullName: string; phone: string | null; address: string | null };
  /** the member's own saved shipping addresses (D-24), newest first */
  savedAddresses: MemberAddress[];
};

/** Recipient + the same address fields as "เพิ่มที่อยู่" (D-29). */
type Ship = {
  recipientName: string;
  recipientPhone: string;
  addressLine: string;
  subdistrict: string;
  district: string;
  postalCode: string;
  province: string;
};
const SHIP_KEYS = [
  "recipientName",
  "recipientPhone",
  "addressLine",
  "subdistrict",
  "district",
  "postalCode",
  "province",
] as const;

const fromSaved = (a: MemberAddress): Ship => ({
  recipientName: a.full_name,
  recipientPhone: a.phone,
  addressLine: a.address_line,
  subdistrict: a.subdistrict,
  district: a.district,
  postalCode: a.postal_code,
  province: a.province,
});

/**
 * First values: the saved address the profile points at (the profile picker copies its text), else the
 * newest saved address; with none saved, the name/phone/address typed on the profile.
 */
function initialShip(profile: Props["profile"], saved: MemberAddress[]): Ship {
  const linked = saved.find((a) => formatAddressLines(a).join("\n") === profile.address) ?? saved[0];
  if (linked) return fromSaved(linked);
  return {
    recipientName: profile.fullName,
    recipientPhone: profile.phone ?? "",
    addressLine: profile.address ?? "",
    subdistrict: "",
    district: "",
    postalCode: "",
    province: "",
  };
}

/**
 * S09-F01–F05 Checkout: recipient + address, coupon (validate_coupon), summary, PLACE ORDER.
 * Totals shown here are a preview; place_order() recalculates everything in the database.
 */
export function CheckoutForm({ lines, subtotal, shipping, profile, savedAddresses }: Props) {
  const [state, action, placing] = useActionState<PlaceOrderState, FormData>(placeOrderAction, {});
  const [couponInput, setCouponInput] = useState(state.values?.couponCode ?? "");
  const [coupon, setCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponMsg, setCouponMsg] = useState<string | null>(null);
  const [checking, startCheck] = useTransition();
  const fe = state.fieldErrors ?? {};
  const v = state.values;
  const [ship, setShip] = useState<Ship>(() => initialShip(profile, savedAddresses));
  const set = (key: keyof Ship) => (e: { target: { value: string } }) =>
    setShip((s) => ({ ...s, [key]: e.target.value }));
  // which saved address the fields still match exactly (editing a field clears the selection)
  const pickedId =
    savedAddresses.find((a) => {
      const f = fromSaved(a);
      return SHIP_KEYS.every((k) => f[k] === ship[k]);
    })?.id ?? "";
  const formRef = useFocusFirstError(state);

  const shippingFee = subtotal >= shipping.freeMin ? 0 : shipping.flatFee; // D-04: before coupon
  const discount = coupon?.discount ?? 0;
  const total = subtotal - discount + shippingFee;

  const applyCoupon = () =>
    startCheck(async () => {
      setCouponMsg(null);
      const res = await validateCouponAction(couponInput);
      if (res.valid) {
        setCoupon({ code: res.code, discount: res.discount });
        setCouponInput(res.code);
      } else {
        setCoupon(null);
        setCouponMsg(res.message);
      }
    });

  return (
    <form
      ref={formRef}
      action={action}
      noValidate
      className="grid items-start gap-6 lg:grid-cols-[1fr_400px]"
    >
      <section
        aria-labelledby="ship-heading"
        className="flex flex-col gap-4 rounded-card border border-card-border bg-card p-6"
      >
        <h2 id="ship-heading" className="font-display text-xl font-semibold">
          ข้อมูลจัดส่ง
        </h2>

        {state.error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-btn border border-danger/40 bg-danger/10 p-3 text-sm text-danger"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              {state.error}{" "}
              {state.outOfStockSku && (
                <Link href="/cart" className="font-semibold underline">
                  กลับไปที่ตะกร้า
                </Link>
              )}
            </span>
          </div>
        )}

        {/* D-29: pick a saved address → every field below is filled; still editable before ordering */}
        {savedAddresses.length > 0 ? (
          <Field
            id="savedAddress"
            label="เลือกจากที่อยู่ที่บันทึกไว้"
            hint="เลือกแล้วระบบจะเติมข้อมูลด้านล่างให้ แก้ไขต่อได้ก่อนสั่งซื้อ"
          >
            <Select
              id="savedAddress"
              value={pickedId}
              onChange={(e) => {
                const a = savedAddresses.find((x) => x.id === e.target.value);
                if (a) setShip(fromSaved(a));
              }}
            >
              <option value="" disabled>
                — กรอกเอง / เลือกที่อยู่ ({savedAddresses.length} รายการ) —
              </option>
              {savedAddresses.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.full_name} — {a.address_line}, {a.province} {a.postal_code}
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <p className="text-sm text-ink-soft">
            ยังไม่มีที่อยู่ที่บันทึกไว้ —{" "}
            <Link href="/dashboard/addresses/new" className="text-link hover:underline">
              เพิ่มที่อยู่สำหรับจัดส่ง
            </Link>{" "}
            ไว้ใช้ครั้งต่อไป
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="recipientName" label="ชื่อผู้รับ" error={fe.recipientName} required>
            <Input
              id="recipientName"
              name="recipientName"
              autoComplete="name"
              maxLength={100}
              value={ship.recipientName}
              onChange={set("recipientName")}
              invalid={Boolean(fe.recipientName)}
              required
            />
          </Field>
          <Field id="recipientPhone" label="เบอร์โทร" error={fe.recipientPhone} required>
            <Input
              id="recipientPhone"
              name="recipientPhone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={15}
              placeholder="0812345678"
              value={ship.recipientPhone}
              onChange={set("recipientPhone")}
              invalid={Boolean(fe.recipientPhone)}
              required
            />
          </Field>
        </div>

        <Field
          id="addressLine"
          label="ที่อยู่"
          hint="บ้านเลขที่ หมู่บ้าน อาคาร ซอย ถนน ฯลฯ"
          error={fe.addressLine}
          required
        >
          <Textarea
            id="addressLine"
            name="addressLine"
            rows={3}
            maxLength={300}
            autoComplete="street-address"
            value={ship.addressLine}
            onChange={set("addressLine")}
            invalid={Boolean(fe.addressLine)}
            required
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="subdistrict" label="ตำบล / แขวง" error={fe.subdistrict} required>
            <Input
              id="subdistrict"
              name="subdistrict"
              maxLength={100}
              value={ship.subdistrict}
              onChange={set("subdistrict")}
              invalid={Boolean(fe.subdistrict)}
              required
            />
          </Field>
          <Field id="district" label="อำเภอ / เขต" error={fe.district} required>
            <Input
              id="district"
              name="district"
              maxLength={100}
              value={ship.district}
              onChange={set("district")}
              invalid={Boolean(fe.district)}
              required
            />
          </Field>
          <Field id="postalCode" label="รหัสไปรษณีย์" error={fe.postalCode} required>
            <Input
              id="postalCode"
              name="postalCode"
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={5}
              value={ship.postalCode}
              onChange={set("postalCode")}
              invalid={Boolean(fe.postalCode)}
              required
            />
          </Field>
          <Field id="province" label="จังหวัด" error={fe.province} required>
            <Input
              id="province"
              name="province"
              maxLength={100}
              value={ship.province}
              onChange={set("province")}
              invalid={Boolean(fe.province)}
              required
            />
          </Field>
        </div>

        <Field id="note" label="หมายเหตุ (ไม่บังคับ)" error={fe.note}>
          <Input id="note" name="note" maxLength={500} defaultValue={v?.note} invalid={Boolean(fe.note)} />
        </Field>
      </section>

      <aside
        aria-labelledby="sum-heading"
        className="flex flex-col gap-4 rounded-card border border-card-border bg-card p-6 lg:sticky lg:top-28"
      >
        <h2 id="sum-heading" className="font-display text-xl font-semibold">
          Order Summary
        </h2>
        <ul className="flex max-h-72 flex-col gap-3 overflow-y-auto pr-1">
          {lines.map((l) => (
            <li key={l.cartItemId} className="flex items-center gap-3 text-sm">
              <ProductImage
                src={l.imageUrl}
                alt={l.name}
                sizes="48px"
                className="size-12 shrink-0 rounded-btn bg-canvas"
              />
              <span className="line-clamp-2 flex-1">
                {l.name} <span className="text-ink-muted">×{l.quantity}</span>
              </span>
              <span className="shrink-0 font-semibold">{formatTHB(l.lineTotal)}</span>
            </li>
          ))}
        </ul>

        {/* Coupon — 1 per order (D-03) */}
        <div className="flex flex-col gap-2 border-t border-line pt-4">
          <label
            htmlFor="couponCode"
            className="inline-flex items-center gap-2 text-sm font-medium text-ink-soft"
          >
            <Ticket className="size-4" aria-hidden /> คูปองส่วนลด
          </label>
          <div className="flex gap-2">
            <input
              id="couponCode"
              name="couponCode"
              value={couponInput}
              onChange={(e) => {
                setCouponInput(e.target.value.toUpperCase());
                setCoupon(null);
                setCouponMsg(null);
              }}
              placeholder="เช่น WELCOME10"
              maxLength={40}
              autoComplete="off"
              aria-invalid={Boolean(couponMsg || fe.couponCode) || undefined}
              className="h-10 min-w-0 flex-1 rounded-btn border border-input-border bg-input px-3 text-sm text-input-text uppercase placeholder:text-ink-muted placeholder:normal-case aria-invalid:border-danger"
            />
            {coupon ? (
              <Button
                variant="ghost"
                onClick={() => {
                  setCoupon(null);
                  setCouponInput("");
                }}
                aria-label="นำคูปองออก"
              >
                <X className="size-4" aria-hidden />
              </Button>
            ) : (
              <Button
                variant="outline"
                onClick={applyCoupon}
                loading={checking}
                disabled={!couponInput.trim()}
              >
                Apply
              </Button>
            )}
          </div>
          {(couponMsg || fe.couponCode) && (
            <p role="alert" className="text-sm text-danger">
              {couponMsg ?? fe.couponCode}
            </p>
          )}
          {coupon && <p className="text-sm text-success">ใช้คูปอง {coupon.code} แล้ว</p>}
        </div>

        <dl className="flex flex-col gap-2 border-t border-line pt-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-ink-soft">Subtotal</dt>
            <dd>{formatTHB(subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-ink-soft">Discount</dt>
            <dd className={discount ? "text-success" : ""}>−{formatTHB(discount)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-ink-soft">Shipping</dt>
            <dd>{shippingFee === 0 ? "ฟรี" : formatTHB(shippingFee)}</dd>
          </div>
          <div className="mt-1 flex justify-between border-t border-line pt-3 text-base font-bold">
            <dt>Total</dt>
            <dd className="font-display text-xl text-highlight">{formatTHB(total)}</dd>
          </div>
        </dl>
        <p className="text-xs text-ink-muted">
          ส่งฟรีเมื่อซื้อครบ {formatTHB(shipping.freeMin)} (คิดจากยอดก่อนหักคูปอง) · ราคารวม VAT แล้ว
        </p>

        <Button type="submit" size="lg" loading={placing} className="w-full">
          PLACE ORDER
        </Button>
      </aside>
    </form>
  );
}
