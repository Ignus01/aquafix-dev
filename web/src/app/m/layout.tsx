import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { getCurrentUser, getCurrentUserRoles } from "@/lib/auth";
import { isInspectionWriter } from "@/lib/inspections/permissions";
import { listLocationStatus } from "../admin/incidents/actions";
import { OfflineBanner, SavedToast, ServiceWorker } from "./components";
import { TabBar } from "./tab-bar";

export const metadata: Metadata = {
  title: "AquaFix Field",
  applicationName: "AquaFix Field",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "AquaFix", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  // The page colour (design/tokens.mjs `page`): no coloured header any more.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f6f9" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1020" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function FieldLayout({ children }: { children: React.ReactNode }) {
  // Same reads as the Home screen (who may inspect, which sites are off),
  // for the tab bar. Signed out (login redirect pending): no tabs data.
  const user = await getCurrentUser();
  const [roles, locations] = user
    ? await Promise.all([getCurrentUserRoles(), listLocationStatus().catch(() => [])])
    : [[], []];
  const sitesOff = locations.filter((l) => !l.is_operational).length;
  return (
    <div className="flex min-h-dvh justify-center bg-sunken text-ink [-webkit-tap-highlight-color:transparent]">
      <div className="relative flex min-h-dvh w-full max-w-[480px] flex-col bg-page pb-[calc(64px+env(safe-area-inset-bottom))] shadow-xl">
        {children}
        <TabBar inspect={isInspectionWriter(roles)} sitesOff={sitesOff} />
      </div>
      <OfflineBanner />
      <Suspense>
        <SavedToast />
      </Suspense>
      <ServiceWorker />
    </div>
  );
}
