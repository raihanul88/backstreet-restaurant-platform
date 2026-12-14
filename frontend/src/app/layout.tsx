import type { Metadata, Viewport } from "next";
import { Cinzel, Fanwood_Text, Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import InitColorSchemeScript from "@mui/material/InitColorSchemeScript";
import ThemeRegistry from "@/theme/ThemeRegistry";
import "./globals.css";

const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const display = Fraunces({ subsets: ["latin"], variable: "--font-display", display: "swap", weight: ["600", "700", "800"] });
// Customer site: engraved capitals for the wordmark/section titles, old-style serif for headings.
const caps = Cinzel({ subsets: ["latin"], variable: "--font-caps", display: "swap", weight: ["500", "600", "700"] });
const serif = Fanwood_Text({ subsets: ["latin"], variable: "--font-serif", display: "swap", weight: "400", style: ["normal", "italic"] });

export const metadata: Metadata = {
  title: { default: "Backstreet Rest — Order online", template: "%s · Backstreet Rest" },
  description: "Order from Backstreet Rest at Rongdhonu Food Court, Daffodil International University. Pickup or campus delivery, pay with cash, bKash or Nagad.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F6EEDC" },
    { media: "(prefers-color-scheme: dark)", color: "#140D0B" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${sans.variable} ${display.variable} ${caps.variable} ${serif.variable}`}>
      <body>
        <InitColorSchemeScript attribute="data" defaultMode="light" />
        <ThemeRegistry>{children}</ThemeRegistry>
      </body>
    </html>
  );
}
