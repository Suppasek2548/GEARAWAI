import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Chakra_Petch, IBM_Plex_Sans_Thai } from "next/font/google";
import { DARK_CANVAS } from "@/lib/theme";
import { ThemeHead } from "@/components/layout/theme-head";
import { ThemeAccount } from "@/components/layout/theme-account";
import { ThemedToaster } from "@/components/layout/themed-toaster";
import "./globals.css";

// M17 (proposed): Chakra Petch for headings/prices, IBM Plex Sans Thai for body — both include Thai glyphs
const chakra = Chakra_Petch({
  variable: "--font-chakra",
  subsets: ["latin", "thai"],
  weight: ["500", "600", "700"],
  display: "swap",
});

const plexThai = IBM_Plex_Sans_Thai({
  variable: "--font-plex-thai",
  subsets: ["latin", "thai"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "GEARAWAI — LEVEL UP YOUR GEAR",
    template: "%s | GEARAWAI",
  },
  description: "GEARAWAI ร้านค้าออนไลน์อุปกรณ์ Gaming Gear และอุปกรณ์ IT (โครงงานเพื่อการศึกษา)",
};

export const viewport: Viewport = {
  themeColor: DARK_CANVAS, // the theme switcher / ThemeSync set it to the chosen theme's canvas (D-30)
  colorScheme: "dark light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-theme="dark" (Original Dark) is the default; the inline script in <ThemeHead> picks the visitor's theme
    // before first paint, which is why React must not warn about the attributes differing from the server HTML.
    <html
      lang="th"
      data-theme="dark"
      data-theme-mode="dark"
      suppressHydrationWarning
      className={`${chakra.variable} ${plexThai.variable} h-full`}
    >
      <head>
        <ThemeHead />
      </head>
      <body className="flex min-h-full flex-col">
        {children}
        <ThemedToaster />
        {/* session-dependent: the signed-in account's saved theme (D-30) */}
        <Suspense fallback={null}>
          <ThemeAccount />
        </Suspense>
      </body>
    </html>
  );
}
