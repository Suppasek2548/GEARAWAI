import type { Metadata, Viewport } from "next";
import { Chakra_Petch, IBM_Plex_Sans_Thai } from "next/font/google";
import { THEME_COLORS, THEME_INIT_SCRIPT } from "@/lib/theme";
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
  themeColor: THEME_COLORS.dark, // the toggle updates it when the user picks Light (D-28)
  colorScheme: "dark light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-theme="dark" is the default (D-28); the inline script may switch it to light before first paint,
    // which is why React must not warn about the attribute differing from the server HTML.
    <html
      lang="th"
      data-theme="dark"
      suppressHydrationWarning
      className={`${chakra.variable} ${plexThai.variable} h-full`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        {children}
        <ThemedToaster />
      </body>
    </html>
  );
}
