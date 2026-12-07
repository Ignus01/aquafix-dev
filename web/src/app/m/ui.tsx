import Link from "next/link";
import { ChevronLeftIcon } from "./icons";

// Field-app recipes from the design system (design/README.md, "Field").
// White cards on a cool grey page, one teal accent, soft status chips.
// Sized for gloves and sunlight: 54 px inputs, 50 px buttons, 17 px text.
export const mInput =
  "w-full rounded-field border border-border-strong bg-card px-4 text-field text-ink outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/20 h-[54px] disabled:border-border disabled:bg-sunken disabled:text-muted aria-invalid:border-danger";
export const mLabel = "mb-1.5 block text-lead font-semibold text-ink";
const mBtn =
  "inline-flex h-[50px] items-center justify-center gap-2 rounded-field px-6 text-field font-semibold transition active:scale-[0.97] disabled:opacity-60";
// The one main action on a screen (Save, Submit).
export const mBtnPrimary = `${mBtn} min-w-[110px] bg-primary text-on-primary`;
// A strong action that is not the save (Add note, Transfer).
export const mBtnStrong = `${mBtn} bg-ink text-page`;
// Cancel, Close, Back.
export const mBtnSecondary = `${mBtn} border border-border-strong bg-card font-medium text-ink`;

// Cards and grouped lists: white card, 1 px line, 16 px corners. Rows inside
// a list are split by dividers (`mListRow`).
export const mCard = "rounded-tile border border-border bg-card";
export const mList = `${mCard} mx-4 overflow-hidden divide-y divide-border`;
export const mListRow = "block px-4 py-3.5 active:bg-primary-soft";
// The floating New / Report button above the tab bar.
export const mFab =
  "fixed right-[max(1rem,calc(50%-224px))] bottom-[calc(80px+env(safe-area-inset-bottom))] z-20 flex h-[52px] items-center justify-center gap-1.5 rounded-full bg-primary pr-6 pl-5 text-field font-semibold text-on-primary shadow-dialog transition active:scale-95";

// Screen titles. Top-level screens (the tabs, forms) show a large title on
// the page itself; screens reached from a list get a quiet bar with a teal
// back chevron and the title centred. No coloured header.
export function Header({
  title,
  backHref,
  subtitle,
}: {
  title: string;
  backHref?: string;
  subtitle?: string;
  /** @deprecated kept for old call sites; large titles need no logo. */
  brand?: boolean;
}) {
  if (backHref) {
    return (
      <header className="sticky top-0 z-30 flex min-h-[56px] shrink-0 items-center border-b border-border bg-page/90 px-2 pt-[env(safe-area-inset-top)] backdrop-blur">
        <Link href={backHref} aria-label="Back" className="flex h-12 w-12 items-center justify-center rounded-full text-primary active:bg-primary-soft">
          <ChevronLeftIcon className="h-6 w-6" />
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-center text-lead font-semibold">{title}</h1>
        <div className="w-12" />
      </header>
    );
  }
  return (
    <header className="shrink-0 px-4 pt-[calc(20px+env(safe-area-inset-top))] pb-1">
      <h1 className="text-display font-bold tracking-tight">{title}</h1>
      {subtitle && <p className="mt-0.5 text-field-meta text-muted">{subtitle}</p>}
    </header>
  );
}

// A muted label above a card or list ("Work", "Not operational").
export function Section({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <h2 className={`mx-5 mt-5 mb-2 text-field-meta font-semibold text-muted ${className}`}>{children}</h2>;
}

// A home-screen tile: card with an icon chip, label and a short line of
// detail, optional count badge (red when something is wrong).
export function Tile({
  href,
  label,
  meta,
  badge,
  alert,
  children,
}: {
  href: string;
  label: string;
  meta?: string;
  badge?: number;
  // A red badge: something is wrong (sites off), not just waiting.
  alert?: boolean;
  children: React.ReactNode;
}) {
  const count = badge !== undefined && badge > 0 ? badge : 0;
  return (
    <Link
      href={href}
      aria-label={count ? `${label}, ${count}` : label}
      className={`${mCard} flex min-h-[124px] flex-col items-start gap-3 p-4 text-ink transition active:scale-[0.97] active:bg-hover`}
    >
      <span className="flex w-full items-start">
        <span className="flex h-11 w-11 items-center justify-center rounded-card bg-primary-soft text-primary-soft-ink">{children}</span>
        {count > 0 && (
          <span
            className={`ml-auto rounded-full px-2.5 py-0.5 text-[14px] font-semibold ${
              alert ? "bg-danger-solid text-white" : "bg-primary text-on-primary"
            }`}
          >
            {count}
          </span>
        )}
      </span>
      <span>
        <span className="block text-field leading-tight font-semibold">{label}</span>
        {meta && <span className="mt-0.5 block text-[14px] text-muted">{meta}</span>}
      </span>
    </Link>
  );
}

// Fixed Cancel / Save bar that sits above the tab bar.
export function FormFooter({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 mx-auto flex w-full max-w-[480px] items-center justify-between border-t border-border bg-card/90 px-4 py-3 backdrop-blur">
      {children}
    </div>
  );
}

export function ErrorLine({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return <p className="mt-1.5 text-[15px] text-danger">{children}</p>;
}

export function Empty({ icon, children }: { icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center text-[19px] font-medium text-muted">
      {icon && <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft text-primary">{icon}</span>}
      {children}
    </div>
  );
}

// Grey placeholder rows shown while a screen loads (see loading.tsx).
export function SkeletonList({ rows = 6 }: { rows?: number }) {
  return (
    <div className={`${mList} mt-3 animate-pulse`} aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="px-4 py-4">
          <div className="h-5 w-2/3 rounded bg-border" />
          <div className="mt-3 h-4 w-1/2 rounded bg-sunken" />
        </div>
      ))}
    </div>
  );
}

// Soft status chip, same tones as the back office (admin/status-chip.tsx).
const STATUS_CHIP: Record<string, string> = {
  new: "bg-warning-bg text-warning",
  in_progress: "bg-info-bg text-info",
  completed: "bg-success-bg text-success",
};
const STATUS_DOT: Record<string, string> = {
  new: "bg-warning",
  in_progress: "bg-info",
  completed: "bg-success",
};

export function StatusPill({ status, label }: { status: string; label: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[14px] font-semibold whitespace-nowrap ${
        STATUS_CHIP[status] ?? "bg-neutral-bg text-neutral"
      }`}
    >
      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${STATUS_DOT[status] ?? "bg-neutral"}`} />
      {label}
    </span>
  );
}
