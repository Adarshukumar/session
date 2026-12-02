import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { PlayerProvider } from "@/components/player-provider";
import { AppShell } from "@/components/app-shell";
import "./globals.css";

const inter = localFont({
  src: [
    { path: "../public/fonts/inter_regular.ttf", weight: "400", style: "normal" },
    { path: "../public/fonts/inter_medium.ttf", weight: "500", style: "normal" },
    { path: "../public/fonts/inter_semibold.ttf", weight: "600", style: "normal" },
    { path: "../public/fonts/inter_bold.ttf", weight: "700", style: "normal" },
    { path: "../public/fonts/inter_extrabold.ttf", weight: "800", style: "normal" },
  ],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Nocturne — Music after dark", template: "%s · Nocturne" },
  description: "Nocturne is a source-honest music player with real catalogs, full-track and preview labels, synchronized lyrics, video tools, and a local library.",
  applicationName: "Nocturne",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/nocturne-mark.svg", apple: "/nocturne-mark.svg" },
  openGraph: { title: "Nocturne — Music after dark", description: "Discover, play, and keep music that means something.", type: "website" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b0b0d",
  colorScheme: "dark",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" className={inter.variable}>
    <body><PlayerProvider><AppShell>{children}</AppShell></PlayerProvider></body>
  </html>;
}
