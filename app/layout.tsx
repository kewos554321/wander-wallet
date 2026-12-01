import type { Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { notoSansTC, notoSerifTC } from "@/components/v2/fonts";
import "./globals.css";
import { ThemeProvider } from "@/components/system/theme-provider";
import { LiffProvider } from "@/components/auth/liff-provider";
import { AuthGate } from "@/components/auth/auth-gate";
import ServiceWorkerRegister from "@/components/system/sw-register";
import { DebugOverlay } from "@/components/debug/debug-overlay";
import { rootMetadata } from "@/lib/seo/metadata";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = rootMetadata();

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-TW" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} ${notoSansTC.variable} ${notoSerifTC.variable} font-sans antialiased`}>
        <LiffProvider>
          <ThemeProvider defaultTheme="system" enableSystem>
            <AuthGate>
              {children}
            </AuthGate>
          </ThemeProvider>
        </LiffProvider>
        <ServiceWorkerRegister />
        <DebugOverlay />
      </body>
    </html>
  );
}
