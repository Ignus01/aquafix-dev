"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ThemeSwitch } from "../theme";
import { NAV_COOKIE, type NavGroupState } from "./nav-state";
import {
  ActivityIcon,
  AlertTriangleIcon,
  BarChartIcon,
  ChevronRightIcon,
  ClipboardCheckIcon,
  FlaskIcon,
  GridIcon,
  HomeIcon,
  InboxIcon,
  ListChecksIcon,
  LogOutIcon,
  MenuIcon,
  PackageIcon,
  ReceiptIcon,
  SettingsIcon,
  SlidersIcon,
  TransferIcon,
  UploadIcon,
  UsersIcon,
  WrenchIcon,
  XIcon,
} from "./icons";

type Loc = { pathname: string; tab: string | null };
type NavItem = {
  href: string;
  label: string;
  icon: typeof GridIcon;
  // Defaults to the href's page and everything under it.
  isActive?: (loc: Loc) => boolean;
  // A count shown beside the label (things waiting), hidden at 0.
  badge?: number;
};
type NavSection = {
  label: string;
  items: NavItem[];
  // Secondary sections sit at the bottom of the sidebar, under a divider.
  secondary?: boolean;
};

const STOCK_MANAGER = "/admin/stock-manager";
const under = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

// The Stock Manager is one page of tabs; the Stock group splits it into
// Orders, Stock Summary, and Movements for every other document and the ledger.
const isOrders = ({ pathname, tab }: Loc) =>
  (pathname === STOCK_MANAGER && tab === "purchase-orders") || under(pathname, `${STOCK_MANAGER}/purchase-orders`);
const isSummary = ({ pathname, tab }: Loc) => pathname === STOCK_MANAGER && (tab ?? "summary") === "summary";

// Lab Results is the Quality page itself and its sample pages; Import and
// Parameters sit under the same path.
const QUALITY = "/admin/quality";
const isLabResults = ({ pathname }: Loc) => pathname === QUALITY || under(pathname, `${QUALITY}/samples`);

// Sent to admin (cumulative readings waiting for an admin) is back office
// only; field users see the rest of Work.
function workSection(access: NavAccess): NavSection {
  return {
    label: "Work",
    items: [
      { href: "/admin/inspections", label: "Inspections", icon: ListChecksIcon },
      ...(access.backOffice
        ? [{ href: "/admin/sent-to-admin", label: "Sent to admin", icon: InboxIcon, badge: access.pendingReviews }]
        : []),
      { href: "/admin/incidents", label: "Incidents", icon: AlertTriangleIcon },
      { href: "/admin/services", label: "Services", icon: WrenchIcon },
    ],
  };
}

// What the caller may open, from the admin layout. Without a back-office
// role (lib/auth.ts) there is no Home, Quality, Stock or Setup: the `user`
// role gets Work, a usermanagement_admin gets User Management.
// pendingReviews: readings sent to admin still waiting (0 without back office).
export type NavAccess = { backOffice: boolean; work: boolean; users: boolean; pendingReviews: number };

// Daily work first; configuration and administration folded at the bottom.
function navSections(
  isSystemAdmin: boolean,
  canImportLabResults: boolean,
  canBill: boolean,
  access: NavAccess,
): NavSection[] {
  const admin: NavItem[] = [
    ...(access.users ? [{ href: "/admin/users", label: "User Management", icon: UsersIcon }] : []),
    ...(isSystemAdmin
      ? [
          { href: "/admin/logger-data", label: "Logger Data", icon: ActivityIcon },
          { href: "/admin/settings", label: "System Settings", icon: SettingsIcon },
        ]
      : []),
  ];
  const adminSection: NavSection[] = admin.length > 0 ? [{ label: "Admin", secondary: true, items: admin }] : [];

  if (!access.backOffice) return [...(access.work ? [workSection(access)] : []), ...adminSection];
  return [
    workSection(access),
    {
      label: "Quality",
      items: [
        { href: QUALITY, label: "Lab Results", icon: FlaskIcon, isActive: isLabResults },
        ...(canImportLabResults
          ? [{ href: `${QUALITY}/import`, label: "Import Lab Results", icon: UploadIcon }]
          : []),
      ],
    },
    {
      label: "Stock",
      items: [
        { href: `${STOCK_MANAGER}?tab=purchase-orders`, label: "Orders", icon: ReceiptIcon, isActive: isOrders },
        {
          href: `${STOCK_MANAGER}?tab=transactions`,
          label: "Movements",
          icon: TransferIcon,
          isActive: (loc) => under(loc.pathname, STOCK_MANAGER) && !isOrders(loc) && !isSummary(loc),
        },
        { href: `${STOCK_MANAGER}?tab=summary`, label: "Stock Summary", icon: BarChartIcon, isActive: isSummary },
      ],
    },
    ...(canBill
      ? [
          {
            label: "Billing",
            items: [{ href: "/admin/billing", label: "Invoices", icon: ReceiptIcon }],
          },
        ]
      : []),
    {
      label: "Setup",
      secondary: true,
      items: [
        { href: "/admin/masterdata", label: "Master Files", icon: GridIcon },
        { href: "/admin/stock", label: "Stock Master Files", icon: PackageIcon },
        { href: "/admin/inspection-setup", label: "Inspection Setup", icon: ClipboardCheckIcon },
        { href: `${QUALITY}/parameters`, label: "Quality Parameters", icon: SlidersIcon },
      ],
    },
    ...adminSection,
  ];
}

function saveGroups(groups: NavGroupState) {
  // A year; read back by the admin layout so the server renders the same groups.
  document.cookie = `${NAV_COOKIE}=${encodeURIComponent(JSON.stringify(groups))}; path=/; max-age=31536000; samesite=lax`;
}

// Desktop: a fixed sidebar. Phones (field users logging incidents): a top bar
// with a menu button that slides the same sidebar in.
export function Sidebar({
  email,
  isSystemAdmin,
  access,
  canImportLabResults,
  canBill,
  initialGroups,
  signOutAction,
}: {
  email: string | null;
  isSystemAdmin: boolean;
  access: NavAccess;
  canImportLabResults: boolean;
  canBill: boolean;
  initialGroups: NavGroupState;
  signOutAction: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  // Section label -> open/closed as the user last left it; sections start
  // folded, except the one holding the current page. Shared by the
  // desktop sidebar and the phone drawer, and kept in a cookie.
  const [groups, setGroups] = useState<NavGroupState>(initialGroups);
  const setGroup = (label: string, isOpen: boolean) =>
    setGroups((g) => {
      const next = { ...g, [label]: isOpen };
      saveGroups(next);
      return next;
    });

  const content = {
    email,
    isSystemAdmin,
    access,
    canImportLabResults,
    canBill,
    signOutAction,
    groups,
    setGroup,
  };

  return (
    <>
      <header className="flex h-14 shrink-0 items-center gap-3 bg-chrome px-4 text-chrome-ink md:hidden print:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          className="rounded-control p-1.5 text-chrome-muted hover:bg-chrome-active hover:text-chrome-ink"
        >
          <MenuIcon className="h-5 w-5" />
        </button>
        <span className="text-sm font-semibold tracking-wide">AquaFix</span>
      </header>

      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col bg-chrome text-chrome-muted md:flex print:hidden">
        <SidebarContent {...content} />
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="absolute inset-0 bg-overlay" onClick={() => setOpen(false)} aria-hidden="true" />
          <aside className="relative flex w-64 max-w-[80%] flex-col bg-chrome text-chrome-muted shadow-2xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close menu"
              className="absolute top-4 right-3 rounded-control p-1.5 text-chrome-muted hover:bg-chrome-active hover:text-chrome-ink"
            >
              <XIcon className="h-4 w-4" />
            </button>
            <SidebarContent {...content} onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}
    </>
  );
}

function NavLink({
  item,
  active,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-3 rounded-control px-3 py-2 text-sm font-medium transition-colors ${
        active ? "bg-chrome-active text-chrome-ink" : "text-chrome-muted hover:bg-chrome-active/60 hover:text-chrome-ink"
      }`}
    >
      <Icon className="h-[18px] w-[18px] shrink-0" />
      <span className="flex-1">{item.label}</span>
      {item.badge ? (
        <span
          className="rounded-full bg-warning-bg px-2 py-0.5 text-[11px] font-semibold text-warning tabular-nums"
          aria-label={`${item.badge} waiting`}
        >
          {item.badge}
        </span>
      ) : null}
    </Link>
  );
}

function SidebarContent({
  email,
  isSystemAdmin,
  access,
  canImportLabResults,
  canBill,
  signOutAction,
  groups,
  setGroup,
  onNavigate,
}: {
  email: string | null;
  isSystemAdmin: boolean;
  access: NavAccess;
  canImportLabResults: boolean;
  canBill: boolean;
  signOutAction: () => Promise<void>;
  groups: NavGroupState;
  setGroup: (label: string, isOpen: boolean) => void;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const loc: Loc = { pathname, tab: useSearchParams().get("tab") };
  const isActive = (item: NavItem) => (item.isActive ? item.isActive(loc) : under(pathname, item.href));

  // Section label -> the pathname it was folded on while holding the current
  // page. Moving to another page in that section opens it again, so the
  // current page is never hidden for long.
  const [foldedOn, setFoldedOn] = useState<Record<string, string>>({});

  const sections = navSections(isSystemAdmin, canImportLabResults, canBill, access);

  const renderSection = (section: NavSection) => {
    const hasActive = section.items.some(isActive);
    const isOpen = hasActive ? foldedOn[section.label] !== pathname : (groups[section.label] ?? false);
    const id = `nav-${section.label.replace(/\s+/g, "-").toLowerCase()}`;
    const toggle = () => {
      if (hasActive) {
        setFoldedOn((f) => {
          const next = { ...f };
          if (isOpen) next[section.label] = pathname;
          else delete next[section.label];
          return next;
        });
      }
      setGroup(section.label, !isOpen);
    };
    return (
      <div key={section.label} className="mb-3">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={id}
          onClick={toggle}
          className="group flex w-full items-center justify-between rounded-control px-3 py-1.5 text-[11px] font-semibold tracking-wider text-chrome-faint uppercase transition-colors hover:text-chrome-ink"
        >
          <span className="flex items-center gap-2">
            {section.label}
            {!isOpen && hasActive && (
              <span className="h-1.5 w-1.5 rounded-full bg-card" aria-label="(current page)" />
            )}
          </span>
          <ChevronRightIcon
            className={`h-3.5 w-3.5 shrink-0 opacity-60 transition-transform group-hover:opacity-100 ${isOpen ? "rotate-90" : ""}`}
          />
        </button>
        {isOpen && (
          <div id={id} className="mt-1 flex flex-col gap-0.5">
            {section.items.map((item) => (
              <NavLink key={item.href} item={item} active={isActive(item)} onNavigate={onNavigate} />
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <div className="px-5 py-5">
        <span className="text-sm font-semibold tracking-wide text-chrome-ink">AquaFix</span>
      </div>

      <nav className="flex flex-1 flex-col overflow-y-auto px-3 pb-4">
        {access.backOffice && (
          <div className="mb-4">
            <NavLink
              item={{ href: "/admin", label: "Home", icon: HomeIcon }}
              active={pathname === "/admin"}
              onNavigate={onNavigate}
            />
          </div>
        )}

        {sections.filter((s) => !s.secondary).map(renderSection)}

        <div className="mt-auto border-t border-chrome-ink/10 pt-3">
          {sections.filter((s) => s.secondary).map(renderSection)}
        </div>
      </nav>

      <div className="border-t border-chrome-ink/10 px-4 py-4">
        <div className="mb-3">
          <ThemeSwitch />
        </div>
        {email && <div className="mb-2 truncate text-xs text-chrome-faint">{email}</div>}
        <form action={signOutAction}>
          <button
            type="submit"
            className="flex w-full items-center gap-2 rounded-control px-3 py-2 text-sm font-medium text-chrome-muted transition-colors hover:bg-chrome-active/60 hover:text-chrome-ink"
          >
            <LogOutIcon className="h-[18px] w-[18px]" />
            Sign out
          </button>
        </form>
      </div>
    </>
  );
}
