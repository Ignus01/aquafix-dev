import Link from "next/link";
import { ChevronLeftIcon } from "./icons";

// Field-app recipes from the design system (design/README.md, "Field").
// Sized for gloves and sunlight: 54 px inputs, 50 px buttons, 17 px text.
export const mInput =
  "w-full rounded-card border border-border-strong bg-card px-4 text-field text-ink shadow-raised outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/20 h-[54px] disabled:border-border disabled:bg-sunken disabled:text-muted aria-invalid:border-danger";
export const mLabel = "mb-1.5 block text-lead font-semibold text-ink";
const mBtn =
  "inline-flex h-[50px] items-center justify-center gap-2 rounded-card px-6 text-field font-semibold transition active:scale-[0.97] disabled:opacity-60";
// The one main action on a screen (Save, Submit).
export const mBtnPrimary = `${mBtn} min-w-[110px] bg-primary text-on-primary shadow-raised`;
// A strong action that is not the save (Add note, Transfer).
export const mBtnStrong = `${mBtn} bg-chrome text-chrome-ink shadow-raised`;
// Cancel, Close, Back.
export const mBtnSecondary = `${mBtn} border border-border-strong bg-card font-medium text-ink`;

// The title bar. `brand` shows the Aquafix mark (Home screens); other
// screens get a back arrow.
export function Header({ title, backHref, brand }: { title: string; backHref?: string; brand?: boolean }) {
  return (
    <header className="sticky top-0 z-30 flex min-h-[56px] shrink-0 items-center bg-chrome px-3 pt-[env(safe-area-inset-top)] text-chrome-ink shadow-popover">
      <div className="w-[88px]">
        {brand ? (
          <span className="text-[22px] font-semibold italic tracking-tight">Aquafix</span>
        ) : backHref ? (
          <Link href={backHref} aria-label="Back" className="-ml-1 flex h-12 w-12 items-center justify-center rounded-full active:bg-chrome-active">
            <ChevronLeftIcon className="h-6 w-6" />
          </Link>
        ) : null}
      </div>
      <h1 className="min-w-0 flex-1 truncate text-center text-field-title font-semibold">{title}</h1>
      <div className="w-[88px]" />
    </header>
  );
}

// A home-screen tile: icon in a soft disc, label under it, optional count.
export function Tile({
  href,
  label,
  badge,
  alert,
  children,
}: {
  href: string;
  label: string;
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
      className="relative flex min-h-[148px] flex-col items-center justify-center gap-3 rounded-sheet bg-card px-2 py-5 text-ink shadow-raised ring-1 ring-border transition active:scale-[0.97] active:bg-hover"
    >
      <span className="relative flex h-[72px] w-[72px] items-center justify-center rounded-full bg-primary-soft text-primary-soft-ink">
        {children}
        {count > 0 && (
          <span
            className={`absolute -top-1 -right-3 flex h-[26px] min-w-[26px] items-center justify-center rounded-full px-1.5 text-[15px] font-semibold text-white ring-2 ring-card ${
              alert ? "bg-danger-solid" : "bg-info-solid"
            }`}
          >
            {count}
          </span>
        )}
      </span>
      <span className="text-center text-field-title leading-tight font-semibold">{label}</span>
    </Link>
  );
}

// Fixed Cancel / Save bar that sits above the bottom Home bar.
export function FormFooter({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 mx-auto flex w-full max-w-[480px] items-center justify-between border-t border-border bg-card/95 px-4 py-3 shadow-[0_-4px_12px_rgba(20,26,51,0.06)] backdrop-blur">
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
    <div className="animate-pulse bg-card" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="border-b border-border px-4 py-4">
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
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[15px] font-semibold whitespace-nowrap ${
        STATUS_CHIP[status] ?? "bg-neutral-bg text-neutral"
      }`}
    >
      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${STATUS_DOT[status] ?? "bg-neutral"}`} />
      {label}
    </span>
  );
}
