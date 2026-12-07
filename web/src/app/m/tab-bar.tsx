"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BoxIcon, BuildingShieldIcon, HomeIcon, SearchIcon, WarningIcon } from "./icons";

// The field app's bottom tab bar: Home, Inspect, Incidents, Stock, Sites are
// one tap from anywhere. The active tab is teal; Sites carries a red count
// while locations are off. Inspect only shows for inspection writers (the
// same rule as the Home tile).
export function TabBar({ inspect, sitesOff }: { inspect: boolean; sitesOff: number }) {
  const path = usePathname();
  const tabs = [
    { href: "/m", label: "Home", icon: HomeIcon, active: path === "/m" },
    ...(inspect
      ? [{ href: "/m/inspections", label: "Inspect", icon: SearchIcon, active: path.startsWith("/m/inspections") || path.startsWith("/m/instructions") }]
      : []),
    { href: "/m/incidents", label: "Incidents", icon: WarningIcon, active: path.startsWith("/m/incidents") },
    { href: "/m/stock", label: "Stock", icon: BoxIcon, active: path.startsWith("/m/stock") },
    { href: "/m/location-status", label: "Sites", icon: BuildingShieldIcon, active: path.startsWith("/m/location-status"), count: sitesOff },
  ];
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 mx-auto flex h-[calc(64px+env(safe-area-inset-bottom))] w-full max-w-[480px] border-t border-border bg-card/90 px-1.5 pt-1.5 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      {tabs.map(({ href, label, icon: Icon, active, count }) => (
        <Link
          key={href}
          href={href}
          aria-current={active ? "page" : undefined}
          aria-label={count ? `${label}, ${count} off` : label}
          className={`relative flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-field py-1 text-[12px] font-medium active:bg-primary-soft ${
            active ? "text-primary" : "text-muted"
          }`}
        >
          <Icon className="h-6 w-6" />
          {label}
          {count ? (
            <span className="absolute top-0 left-[calc(50%+6px)] flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-danger-solid px-1 text-[11px] font-bold text-white ring-2 ring-card">
              {count}
            </span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}
