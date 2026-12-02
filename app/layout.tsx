import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono, Public_Sans } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import Providers from "./providers";
import { AuthProvider } from "./AuthProvider";
import { PageLoader } from "@/components/shared/page-loader";
import { AppStopped } from "./_components/app-stopped";

const publicSans = Public_Sans({ subsets: ['latin'], variable: '--font-sans' });

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "FHM Student Management System",
  description: "FHM Student Management System",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={cn("h-full", "antialiased", geistSans.variable, geistMono.variable, "font-sans", publicSans.variable)}
    >
      <body cz-shortcut-listen="true" className="app-bg">
        {/* TEMP: application stopped. Remove <AppStopped /> and uncomment the block below to restore access. */}
        <AppStopped />
        {/* <Providers>
          <Suspense fallback={<PageLoader fullScreen />}>
            <AuthProvider>{children}</AuthProvider>
          </Suspense>
        </Providers> */}
      </body>
    </html>
  );
}
