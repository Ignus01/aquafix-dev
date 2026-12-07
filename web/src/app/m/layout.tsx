import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { getCurrentUserRoles } from "@/lib/auth";
import { isInspectionWriter } from "@/lib/inspections/permissions";
import type { DocKind } from "@/lib/stock-manager/docs";
import { canDoc } from "@/lib/stock-manager/permissions";
import { listLocationStatus } from "../admin/incidents/actions";
import { OfflineBanner, SavedToast, ServiceWorker } from "./components";
import { TabBar, type TabKey } from "./tab-bar";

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

// Stock is reachable when any Stock home tile is (same checks as stock/page.tsx).
const STOCK_READ: DocKind[] = ["work-orders", "loads", "transfers", "stock-takes"];

export default async function FieldLayout({ children }: { children: React.ReactNode }) {
  // Same checks as the Home tiles (page.tsx): Inspect needs an inspection
  // writer, Stock any stock right; Home, Incidents and Sites are for all.
  const [roles, locations] = await Promise.all([getCurrentUserRoles(), listLocationStatus().catch(() => [])]);
  const tabs: TabKey[] = ["home"];
  if (isInspectionWriter(roles)) tabs.push("inspect");
  tabs.push("incidents");
  if (canDoc(roles, "intakes", "create") || STOCK_READ.some((k) => canDoc(roles, k, "read"))) tabs.push("stock");
  tabs.push("sites");
  const sitesOff = locations.filter((l) => !l.is_operational).length;

  return (
    <div className="m-shell flex min-h-dvh justify-center bg-sunken text-ink [-webkit-tap-highlight-color:transparent]">
      <div className="relative flex min-h-dvh w-full max-w-[480px] flex-col bg-page pb-[calc(84px+env(safe-area-inset-bottom))] shadow-xl">
        {children}
        <TabBar tabs={tabs} sitesOff={sitesOff} />
      </div>
      <OfflineBanner />
      <Suspense>
        <SavedToast />
      </Suspense>
      <ServiceWorker />
    </div>
  );
}
