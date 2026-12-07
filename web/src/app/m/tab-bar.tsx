"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BoxIcon, BuildingShieldIcon, ClipboardCheckIcon, HomeIcon, WarningIcon } from "./icons";

export type TabKey = "home" | "inspect" | "incidents" | "stock" | "sites";

const TABS: { key: TabKey; label: string; href: string; icon: React.ComponentType<{ className?: string }>; match: string[] }[] = [
  { key: "home", label: "Home", href: "/m", icon: HomeIcon, match: [] },
  { key: "inspect", label: "Inspect", href: "/m/inspections", icon: ClipboardCheckIcon, match: ["/m/inspections", "/m/instructions"] },
  { key: "incidents", label: "Incidents", href: "/m/incidents", icon: WarningIcon, match: ["/m/incidents"] },
  { key: "stock", label: "Stock", href: "/m/stock", icon: BoxIcon, match: ["/m/stock"] },
  { key: "sites", label: "Sites", href: "/m/location-status", icon: BuildingShieldIcon, match: ["/m/location-status"] },
];

function activeTab(pathname: string): TabKey | null {
  if (pathname === "/m" || pathname === "/m/") return "home";
  const tab = TABS.find((t) => t.match.some((m) => pathname === m || pathname.startsWith(`${m}/`)));
  return tab?.key ?? null;
}

// The field app's bottom navigation. Tabs the user's role can't reach are
// left out (see layout.tsx). Sites carries a red count of sites that are off.
export function TabBar({ tabs, sitesOff }: { tabs: TabKey[]; sitesOff: number }) {
  const pathname = usePathname();
  const current = activeTab(pathname);
  return (
    <nav
      data-tab-bar
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 mx-auto flex w-full max-w-[480px] border-t border-border bg-card px-1 pt-1.5 pb-[max(8px,env(safe-area-inset-bottom))] shadow-popover"
    >
      {TABS.filter((t) => tabs.includes(t.key)).map((t) => {
        const on = current === t.key;
        const count = t.key === "sites" ? sitesOff : 0;
        const Icon = t.icon;
        return (
          <Link
            key={t.key}
            href={t.href}
            aria-current={on ? "page" : undefined}
            aria-label={count ? `${t.label}, ${count} off` : t.label}
            className={`relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[12px] leading-4 ${
              on ? "font-semibold text-primary-soft-ink" : "font-medium text-muted"
            }`}
          >
            <span className={`flex h-[30px] w-14 items-center justify-center rounded-full m-fade ${on ? "bg-primary-soft" : ""}`}>
              <Icon className="h-6 w-6" />
            </span>
            {t.label}
            {count > 0 && (
              <span
                aria-hidden="true"
                className="absolute top-0.5 left-[calc(50%+8px)] flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-card bg-danger-solid px-1 text-[11px] leading-none font-bold text-white"
              >
                {count}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
