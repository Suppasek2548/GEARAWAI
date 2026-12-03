"use client";

import { useState, type CSSProperties } from "react";
import { ChevronDown, Heart, Monitor, Search, ShoppingCart, Smartphone } from "lucide-react";
import { themeDeclarations, type ThemeLook } from "@/lib/theme-tokens";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { controlClasses } from "@/components/ui/field";

const PRODUCTS = [
  { name: "Razer DeathAdder V3 Pro", brand: "Razer", price: "฿4,990", sale: true },
  { name: "Logitech G Pro X TKL", brand: "Logitech", price: "฿6,290", sale: false },
  { name: "HyperX Cloud III", brand: "HyperX", price: "฿3,490", sale: false },
  { name: "SteelSeries QcK Heavy", brand: "SteelSeries", price: "฿990", sale: true },
];

/**
 * A small storefront drawn with the real components (Button, Badge, inputs, cards) inside a wrapper that sets
 * the theme's CSS variables inline — exactly the declarations the stylesheet would use — so what the Admin sees
 * is what members will see, before saving or publishing. Layout follows the frame width (container queries),
 * so the Mobile frame shows the phone layout. Purely visual: nothing inside is a working control.
 */
export function ThemeLivePreview({ look, device }: { look: ThemeLook; device: "desktop" | "mobile" }) {
  const vars = Object.fromEntries(themeDeclarations(look)) as CSSProperties;
  return (
    <div
      inert
      aria-label="ตัวอย่างธีม"
      role="img"
      className={cn(
        // w-full: a size container takes no width from its content, so it must be given one
        "@container mx-auto w-full overflow-hidden rounded-card border border-line transition-[max-width] duration-300",
        device === "mobile" ? "max-w-[375px]" : "max-w-full",
      )}
      style={{ ...vars, colorScheme: look.base_mode }}
    >
      <div className="bg-canvas font-sans text-ink">
        {/* header */}
        <div className="flex h-12 items-center gap-3 border-b border-line bg-surface px-4">
          <span className="font-display text-base font-bold">
            GEAR<span className="text-highlight">AWAI</span>
          </span>
          <nav className="hidden gap-4 text-sm text-ink-soft @2xl:flex">
            <span className="text-ink">Shop</span>
            <span>Deals</span>
            <span>Booking</span>
          </nav>
          <div className="ml-auto hidden w-48 @xl:block">
            <div className={cn(controlClasses, "flex h-8 items-center gap-2 px-3 text-xs text-ink-muted")}>
              <Search className="size-3.5" aria-hidden /> ค้นหาสินค้า
            </div>
          </div>
          <ShoppingCart className="ml-auto size-5 text-ink-soft @xl:ml-0" aria-hidden />
        </div>

        {/* hero */}
        <div className="flex flex-col gap-3 p-5">
          <Badge tone="sale" className="self-start">
            Flash Sale
          </Badge>
          <p className="font-display text-xl font-bold @2xl:text-2xl">เกมมิ่งเกียร์ราคาพิเศษ</p>
          <p className="text-sm text-ink-soft">เมาส์ คีย์บอร์ด หูฟัง ลดสูงสุด 30% ถึงสิ้นเดือนนี้</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm">ซื้อเลย</Button>
            <Button size="sm" variant="secondary">
              ดูโปรโมชัน
            </Button>
            <Button size="sm" variant="outline">
              ดูทั้งหมด
            </Button>
          </div>
        </div>

        {/* products */}
        <div className="bg-canvas-alt p-5">
          <p className="mb-3 font-display text-base font-semibold">สินค้าแนะนำ</p>
          <div className="grid grid-cols-2 gap-3 @2xl:grid-cols-4">
            {PRODUCTS.map((p) => (
              <div
                key={p.name}
                className="flex flex-col gap-2 rounded-card border border-card-border bg-card p-3"
              >
                <div className="relative aspect-square rounded-btn bg-elevated">
                  {p.sale && (
                    <Badge tone="sale" className="absolute top-1.5 left-1.5 h-5 px-2 text-[10px]">
                      -20%
                    </Badge>
                  )}
                  <Heart className="absolute top-1.5 right-1.5 size-4 text-ink-muted" aria-hidden />
                </div>
                <p className="line-clamp-2 text-sm leading-snug">{p.name}</p>
                <p className="text-xs text-ink-muted">{p.brand}</p>
                <div className="mt-auto flex items-center justify-between gap-1">
                  <span className="font-bold text-highlight">{p.price}</span>
                  <Button size="sm" className="h-7 px-2 text-xs">
                    ใส่ตะกร้า
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* form + status + menus */}
        <div className="grid gap-3 p-5 @2xl:grid-cols-2">
          <div className="flex flex-col gap-3 rounded-card border border-card-border bg-card p-4">
            <p className="font-display font-semibold">เข้าสู่ระบบ</p>
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-ink-soft">อีเมล</span>
              <div className={cn(controlClasses, "flex h-10 items-center text-sm")}>member@example.com</div>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-ink-soft">รหัสผ่าน (กำลังพิมพ์)</span>
              <div
                className={cn(
                  controlClasses,
                  "flex h-10 items-center border-focus text-sm outline-2 outline-offset-0 outline-focus",
                )}
              >
                ••••••••
              </div>
            </div>
            <span className="text-sm text-link">ลืมรหัสผ่าน?</span>
            <Button size="sm" className="w-full">
              เข้าสู่ระบบ
            </Button>
          </div>

          <div className="flex flex-col gap-3 rounded-card border border-card-border bg-card p-4">
            <p className="font-display font-semibold">สถานะคำสั่งซื้อ</p>
            <div className="flex flex-wrap gap-2">
              <Badge tone="success">ชำระแล้ว</Badge>
              <Badge tone="warning">รอตรวจสอบ</Badge>
              <Badge tone="danger">ยกเลิก</Badge>
              <Badge tone="info">กำลังจัดส่ง</Badge>
              <Badge tone="neutral">Draft</Badge>
            </div>
            <div className="flex flex-wrap gap-2 text-sm">
              <span className="rounded-full border border-highlight-bg bg-highlight-bg px-3 py-1 text-on-highlight">
                ทั้งหมด
              </span>
              <span className="rounded-full border border-line px-3 py-1">รอชำระ</span>
            </div>
            <div className="flex flex-col gap-2 @md:flex-row">
              <div className="flex-1 rounded-card border border-line bg-dropdown p-1 text-sm">
                <div className="flex items-center justify-between rounded-btn px-2 py-1.5 text-ink-soft">
                  เรียงตาม <ChevronDown className="size-3.5" aria-hidden />
                </div>
                <div className="rounded-btn bg-elevated px-2 py-1.5">ราคาต่ำไปสูง</div>
                <div className="px-2 py-1.5 text-ink-soft">สินค้าใหม่</div>
              </div>
              <div className="flex flex-1 flex-col gap-2 rounded-card border border-line bg-modal p-3 text-sm">
                <span className="font-semibold">ยืนยันการลบ?</span>
                <span className="text-xs text-ink-soft">Modal / Dialog</span>
                <div className="mt-auto flex justify-end gap-1">
                  <Button size="sm" variant="ghost" className="h-7 px-2 text-xs">
                    ยกเลิก
                  </Button>
                  <Button size="sm" variant="danger" className="h-7 px-2 text-xs">
                    ลบ
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-line bg-surface px-5 py-3 text-xs text-ink-muted">
          © GEARAWAI · ตัวอย่างธีม
        </div>
      </div>
    </div>
  );
}

/** Desktop / Mobile switch + the live preview. */
export function ThemePreviewPanel({ look }: { look: ThemeLook }) {
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  return (
    <div className="flex flex-col gap-3">
      <div
        role="group"
        aria-label="ขนาดหน้าจอตัวอย่าง"
        className="flex gap-1 self-start rounded-btn border border-line p-1"
      >
        {(
          [
            ["desktop", "Desktop", Monitor],
            ["mobile", "Mobile", Smartphone],
          ] as const
        ).map(([value, label, Icon]) => (
          <button
            key={value}
            type="button"
            aria-pressed={device === value}
            onClick={() => setDevice(value)}
            className={cn(
              "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-btn px-3 text-sm",
              device === value
                ? "bg-brand-primary font-semibold text-on-primary"
                : "text-ink-soft hover:bg-elevated",
            )}
          >
            <Icon className="size-4" aria-hidden /> {label}
          </button>
        ))}
      </div>
      <ThemeLivePreview look={look} device={device} />
    </div>
  );
}
