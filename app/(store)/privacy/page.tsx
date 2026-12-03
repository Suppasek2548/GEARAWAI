import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getPublicSettings } from "@/lib/data/site";
import { Breadcrumb } from "@/components/shared/breadcrumb";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/misc";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "นโยบายความเป็นส่วนตัวของเว็บไซต์ GEARAWAI — ข้อมูลที่เก็บ วัตถุประสงค์ และสิทธิ์ของผู้ใช้",
};

const UPDATED = "3 ธันวาคม 2569";

/**
 * Privacy policy (D-27 — required by Google to publish the OAuth consent screen). Describes only what the
 * system really stores and does: tables in DATABASE_DESIGN / migrations 0001–0020, Supabase Auth + Storage,
 * Vercel hosting, Google sign-in with the openid/email/profile scopes. Contact details come from site_settings.
 */
export default function PrivacyPage() {
  return (
    <>
      <PageHeader title="Privacy Policy">
        <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Privacy Policy" }]} />
      </PageHeader>
      <div className="container-page flex flex-col gap-8 py-10">
        <article className="mx-auto flex w-full max-w-3xl flex-col gap-8 rounded-card border border-line bg-surface p-6 md:p-10">
          <header className="flex flex-col gap-2">
            <h1 className="font-display text-3xl font-bold">นโยบายความเป็นส่วนตัว</h1>
            <p className="text-sm text-ink-muted">ปรับปรุงล่าสุด: {UPDATED}</p>
            <p className="text-ink-soft">
              GEARAWAI (gearawai.vercel.app) เป็นเว็บไซต์ร้านค้าออนไลน์อุปกรณ์ Gaming Gear และอุปกรณ์ IT ที่จัดทำขึ้นเป็น
              <strong className="text-ink">โครงงานเพื่อการศึกษา</strong> ราคาและข้อมูลสินค้าเป็นข้อมูลตัวอย่าง
              และระบบชำระเงินเป็นระบบจำลอง นโยบายนี้อธิบายว่าเว็บไซต์เก็บข้อมูลส่วนบุคคลใด ใช้อย่างไร และคุณมีสิทธิ์อะไรบ้าง
            </p>
          </header>

          <Section title="1. ข้อมูลที่เราเก็บ">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <b>ข้อมูลบัญชี:</b> ชื่อ-นามสกุล อีเมล เบอร์โทรศัพท์ ที่อยู่ในโปรไฟล์ รูปโปรไฟล์ (ถ้าอัปโหลด) และวันเกิด (ไม่บังคับ
                ใช้สำหรับสิทธิพิเศษวันเกิด)
              </li>
              <li>
                <b>ที่อยู่สำหรับจัดส่ง:</b> ชื่อผู้รับ เบอร์โทร และที่อยู่ที่คุณบันทึกไว้
              </li>
              <li>
                <b>ข้อมูลการสั่งซื้อ:</b> รายการสินค้า ยอดชำระ ชื่อ เบอร์โทร และที่อยู่ผู้รับ และไฟล์สลิปการชำระเงินที่คุณแนบ
              </li>
              <li>
                <b>ข้อมูลการใช้งานอื่น:</b> รายการโปรด ตะกร้าสินค้า การจองบริการ (ชื่อ เบอร์โทร อีเมลผู้ติดต่อ) คะแนนสะสม คูปอง
                และข้อความที่ส่งผ่านแบบฟอร์มติดต่อร้าน
              </li>
              <li>
                <b>รหัสผ่าน:</b> จัดการโดยระบบยืนยันตัวตนของ Supabase ซึ่งเก็บในรูปแบบที่เข้ารหัสแล้ว
                เว็บไซต์ไม่ได้เก็บหรือมองเห็นรหัสผ่านของคุณ
              </li>
            </ul>
          </Section>

          <Section title="2. การเข้าสู่ระบบด้วย Google">
            <p>
              หากคุณเลือก &ldquo;Continue with Google&rdquo; เว็บไซต์ขอสิทธิ์เฉพาะข้อมูลพื้นฐาน (openid, email, profile)
              ได้แก่ ชื่อ อีเมล และลิงก์รูปโปรไฟล์ Google ซึ่งระบบยืนยันตัวตนของ Supabase จัดเก็บไว้ เว็บไซต์นำ
              <b>ชื่อและอีเมล</b>มาใช้สร้างและระบุบัญชีสมาชิกของคุณเท่านั้น
            </p>
            <p>
              เว็บไซต์<b>ไม่ได้</b>ขอสิทธิ์เข้าถึง Gmail, Google Drive, รายชื่อติดต่อ หรือข้อมูลอื่นในบัญชี Google ของคุณ
              และไม่ได้รับรหัสผ่าน Google ของคุณ คุณยกเลิกสิทธิ์ของ GEARAWAI ได้ทุกเมื่อที่{" "}
              <a
                href="https://myaccount.google.com/permissions"
                target="_blank"
                rel="noopener noreferrer"
                className="text-brand-accent hover:underline"
              >
                myaccount.google.com/permissions
              </a>
            </p>
          </Section>

          <Section title="3. วัตถุประสงค์ในการใช้ข้อมูล">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>สร้างและจัดการบัญชีสมาชิก และยืนยันตัวตนเมื่อเข้าสู่ระบบ</li>
              <li>ดำเนินการคำสั่งซื้อ ตรวจสอบการชำระเงิน และจัดส่งสินค้า</li>
              <li>จัดการการจองบริการ คะแนนสะสม การแลกของรางวัล และคูปอง (รวมถึงสิทธิพิเศษวันเกิด)</li>
              <li>ตอบกลับข้อความที่คุณติดต่อร้าน</li>
              <li>ดูแลความปลอดภัยของบัญชีและระบบ</li>
            </ul>
          </Section>

          <Section title="4. การเปิดเผยข้อมูลและผู้ให้บริการที่เกี่ยวข้อง">
            <p>
              เรา<b>ไม่ขาย ไม่ให้เช่า และไม่แบ่งปัน</b>ข้อมูลส่วนบุคคลของคุณเพื่อการโฆษณา
              ข้อมูลถูกประมวลผลผ่านผู้ให้บริการที่จำเป็นต่อการทำงานของเว็บไซต์เท่านั้น ได้แก่
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <b>Supabase</b> — ฐานข้อมูล ระบบยืนยันตัวตน และพื้นที่เก็บไฟล์ (เช่น รูปโปรไฟล์และสลิปการชำระเงิน)
              </li>
              <li>
                <b>Vercel</b> — ผู้ให้บริการโฮสต์เว็บไซต์
              </li>
              <li>
                <b>Google</b> — เฉพาะเมื่อคุณเลือกเข้าสู่ระบบด้วย Google
              </li>
            </ul>
            <p>ภายในร้าน ผู้ดูแลระบบเข้าถึงข้อมูลคำสั่งซื้อ การชำระเงิน การจอง และข้อมูลลูกค้าเท่าที่จำเป็นต่อการให้บริการ</p>
          </Section>

          <Section title="5. คุกกี้">
            <p>
              เว็บไซต์ใช้เฉพาะคุกกี้ที่จำเป็นต่อการทำงาน ได้แก่ คุกกี้รักษาการเข้าสู่ระบบของ Supabase
              และคุกกี้ชั่วคราวระหว่างการตั้งรหัสผ่านใหม่หรือการเข้าสู่ระบบด้วย Google
              เว็บไซต์ไม่ใช้คุกกี้เพื่อการโฆษณาหรือการติดตามข้ามเว็บไซต์
            </p>
          </Section>

          <Section title="6. การรักษาความปลอดภัย">
            <p>
              ข้อมูลรับส่งผ่านการเชื่อมต่อที่เข้ารหัส (HTTPS) และฐานข้อมูลกำหนดสิทธิ์การเข้าถึงรายแถว (Row Level Security)
              สมาชิกแต่ละคนเข้าถึงได้เฉพาะข้อมูลของตนเอง ไฟล์สลิปการชำระเงินเก็บในพื้นที่ที่ไม่เปิดเผยต่อสาธารณะ
            </p>
          </Section>

          <Section title="7. ระยะเวลาการเก็บข้อมูล">
            <p>เราเก็บข้อมูลไว้ตลอดระยะเวลาที่ดำเนินโครงงาน หรือจนกว่าเจ้าของบัญชีจะขอให้ลบ</p>
          </Section>

          <Section title="8. สิทธิ์ของคุณ">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                ดูและแก้ไขข้อมูลส่วนตัวได้ที่หน้า{" "}
                <Link href="/dashboard/profile" className="text-brand-accent hover:underline">
                  Profile
                </Link>{" "}
                และจัดการที่อยู่ได้ที่หน้า{" "}
                <Link href="/dashboard/addresses" className="text-brand-accent hover:underline">
                  ที่อยู่สำหรับจัดส่ง
                </Link>
              </li>
              <li>ขอสำเนาข้อมูล ขอแก้ไข หรือขอลบบัญชีและข้อมูลส่วนบุคคล โดยติดต่อร้านตามช่องทางด้านล่าง</li>
              <li>ยกเลิกการเชื่อมต่อบัญชี Google ได้ตามข้อ 2</li>
            </ul>
          </Section>

          <Section title="9. ติดต่อเรา">
            <Suspense fallback={<Skeleton className="h-12 w-64" />}>
              <PrivacyContact />
            </Suspense>
          </Section>

          <Section title="10. การเปลี่ยนแปลงนโยบาย">
            <p>หากมีการเปลี่ยนแปลงนโยบายนี้ เราจะปรับปรุงหน้านี้และแก้ไขวันที่ &ldquo;ปรับปรุงล่าสุด&rdquo; ด้านบน</p>
          </Section>

          <section
            lang="en"
            aria-labelledby="en-summary"
            className="flex flex-col gap-2 rounded-card border border-line bg-canvas p-5 text-sm text-ink-soft"
          >
            <h2 id="en-summary" className="font-display text-lg font-semibold text-ink">
              Privacy Policy — English summary
            </h2>
            <p>
              GEARAWAI is an educational e-commerce project (demo prices, simulated payments). We store the
              account, address, order, booking, points and contact-form data you give us, only to run the
              store. With &ldquo;Continue with Google&rdquo; we request only the openid, email and profile
              scopes and use your name and e-mail to create your account; we never access Gmail, Drive or
              contacts. Data is processed by Supabase (database, authentication, file storage) and hosted on
              Vercel. We do not sell or share personal data for advertising, and we use only essential
              cookies. You can edit your profile on the website, or contact us (details above) to request a
              copy or deletion of your data. Last updated: 3 December 2026.
            </p>
          </section>
        </article>
      </div>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 leading-relaxed text-ink-soft">
      <h2 className="font-display text-xl font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}

async function PrivacyContact() {
  const { store_contact: c } = await getPublicSettings();
  return (
    <div className="flex flex-col gap-1.5">
      <p>หากมีคำถามหรือต้องการใช้สิทธิ์เกี่ยวกับข้อมูลส่วนบุคคล ติดต่อร้าน GEARAWAI ได้ที่</p>
      <ul className="list-disc space-y-1 pl-5">
        {c.email && (
          <li>
            อีเมล:{" "}
            <a href={`mailto:${c.email}`} className="break-all text-brand-accent hover:underline">
              {c.email}
            </a>
          </li>
        )}
        {c.phone && <li>โทร: {c.phone}</li>}
        <li>
          แบบฟอร์ม{" "}
          <Link href="/contact" className="text-brand-accent hover:underline">
            ติดต่อเรา
          </Link>
        </li>
      </ul>
    </div>
  );
}
