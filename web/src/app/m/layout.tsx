import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { OfflineBanner, SavedToast, ServiceWorker } from "./components";
import { HomeIcon } from "./icons";

export const metadata: Metadata = {
  title: "AquaFix Field",
  applicationName: "AquaFix Field",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "AquaFix", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  // The chrome navy of the title bar (design/tokens.mjs), per OS theme.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0e1a4f" },
    { media: "(prefers-color-scheme: dark)", color: "#0a1238" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function FieldLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh justify-center bg-sunken text-ink [-webkit-tap-highlight-color:transparent]">
      <div className="relative flex min-h-dvh w-full max-w-[480px] flex-col bg-page pb-[calc(64px+env(safe-area-inset-bottom))] shadow-xl">
        {children}
        <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto flex h-[calc(64px+env(safe-area-inset-bottom))] w-full max-w-[480px] items-start justify-center border-t border-border bg-card pt-1.5 pb-[env(safe-area-inset-bottom)]">
          <Link href="/m" className="flex min-w-[96px] flex-col items-center rounded-[10px] px-4 py-1 text-[14px] font-semibold text-primary active:bg-primary-soft">
            <HomeIcon className="h-7 w-7" />
            Home
          </Link>
        </nav>
      </div>
      <OfflineBanner />
      <Suspense>
        <SavedToast />
      </Suspense>
      <ServiceWorker />
    </div>
  );
}
