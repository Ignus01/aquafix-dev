import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from "./icons";

// Field-app recipes from the design system (design/README.md, "Field").
// Sized for gloves and sunlight: 54 px inputs, 50 px buttons, 17 px text.
export const mInput =
  "w-full h-[54px] rounded-card border border-border-strong bg-card px-3.5 text-field text-ink outline-none m-fade placeholder:text-faint focus:border-primary focus:ring-[3px] focus:ring-primary/20 disabled:border-border disabled:bg-sunken disabled:text-muted read-only:border-border read-only:bg-sunken aria-invalid:border-danger";
// Multi-line notes: same outline, at least four lines.
export const mTextarea =
  "w-full min-h-[96px] rounded-card border border-border-strong bg-card px-3.5 py-3 text-field text-ink outline-none m-fade placeholder:text-faint focus:border-primary focus:ring-[3px] focus:ring-primary/20 disabled:border-border disabled:bg-sunken disabled:text-muted";
export const mLabel = "mb-1.5 block text-lead font-semibold text-ink";
const mBtn =
  "inline-flex h-[50px] items-center justify-center gap-2 rounded-card px-5 text-field font-semibold m-press disabled:opacity-60";
// The one main action on a screen (Save, Submit).
export const mBtnPrimary = `${mBtn} min-w-[110px] bg-primary text-on-primary active:bg-primary-hover`;
// A strong action that is not the save (Add note, Transfer).
export const mBtnStrong = `${mBtn} bg-chrome text-chrome-ink active:bg-chrome-active`;
// Cancel, Close, Back.
export const mBtnSecondary = `${mBtn} border border-border-strong bg-card text-ink active:bg-hover`;

// The title bar: chrome navy, 56 px. `brand` shows the AquaFix wordmark
// (Home); `backHref` a 48 px back button. Tab screens have neither.
export function Header({ title, backHref, brand }: { title: string; backHref?: string; brand?: boolean }) {
  return (
    <header className="sticky top-0 z-30 shrink-0 bg-chrome pt-[env(safe-area-inset-top)] text-chrome-ink shadow-popover">
      <div className="relative flex h-14 items-center px-1">
        {brand ? (
          <span className="absolute left-4 text-[21px] font-semibold tracking-tight italic" aria-hidden="true">
            AquaFix
          </span>
        ) : null}
        <div className="w-12">
          {backHref && !brand ? (
            <Link
              href={backHref}
              aria-label="Back"
              className="flex h-12 w-12 items-center justify-center rounded-card m-press active:bg-chrome-active"
            >
              <ChevronLeftIcon className="h-6 w-6" />
            </Link>
          ) : null}
        </div>
        <h1 className={`min-w-0 flex-1 truncate text-center text-field-title font-semibold ${brand ? "sr-only" : ""}`}>{title}</h1>
        <div className="w-12" />
      </div>
    </header>
  );
}

// Section overline ("WORK", "NOT OPERATIONAL").
export function Overline({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <h2 className={`mt-5 mb-2 px-4 text-overline font-semibold tracking-[0.06em] text-muted uppercase ${className}`}>{children}</h2>
  );
}

// A white card on the page background.
export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-card border border-border bg-card shadow-raised ${className}`}>{children}</div>;
}

// FieldTile: icon in a 72 px soft disc, 19 px label, optional count badge.
// The count is part of the accessible name ("Instructions, 3 waiting").
export function Tile({
  href,
  label,
  badge,
  badgeLabel,
  alert,
  children,
}: {
  href: string;
  label: string;
  badge?: number;
  // Read after the count: "waiting", "sites off".
  badgeLabel?: string;
  // A red badge: something is wrong (sites off), not just waiting.
  alert?: boolean;
  children: React.ReactNode;
}) {
  const count = badge !== undefined && badge > 0 ? badge : 0;
  return (
    <Link
      href={href}
      aria-label={count ? `${label}, ${count}${badgeLabel ? ` ${badgeLabel}` : ""}` : label}
      className="relative flex min-h-[148px] flex-col items-center justify-center gap-3 rounded-sheet border border-border bg-card px-2 py-5 text-ink shadow-raised m-press active:bg-hover"
    >
      <span className="relative flex h-[72px] w-[72px] items-center justify-center rounded-full bg-primary-soft text-primary-soft-ink">
        {children}
        {count > 0 && (
          <span
            className={`absolute -top-1 -right-3 flex h-[26px] min-w-[26px] items-center justify-center rounded-full border-2 border-card px-1.5 text-[15px] leading-none font-semibold text-white ${
              alert ? "bg-danger-solid" : "bg-info-solid"
            }`}
          >
            {count}
          </span>
        )}
      </span>
      <span className="text-center text-field-title font-semibold">{label}</span>
    </Link>
  );
}

// Fixed Cancel / Save bar at the bottom of a form. While it is on screen
// the tab bar hides (globals.css, `.m-shell:has([data-form-footer])`).
export function FormFooter({ children }: { children: React.ReactNode }) {
  return (
    <div
      data-form-footer
      className="fixed inset-x-0 bottom-0 z-30 mx-auto flex w-full max-w-[480px] items-center justify-between gap-3 border-t border-border bg-card px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-popover"
    >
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
    <div className="m-enter flex flex-col items-center gap-3 px-6 py-14 text-center text-field font-medium text-muted">
      {icon && (
        <span className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-primary-soft text-primary-soft-ink [&>svg]:h-8 [&>svg]:w-8">
          {icon}
        </span>
      )}
      {children}
    </div>
  );
}

// Placeholder rows shown while a screen loads (see loading.tsx).
export function SkeletonList({ rows = 6 }: { rows?: number }) {
  return (
    <div className="mt-4 animate-pulse border-y border-border bg-card" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="border-b border-divider px-4 py-4 last:border-b-0">
          <div className="flex justify-between gap-3">
            <div className="h-5 w-1/2 rounded bg-sunken" />
            <div className="h-6 w-20 rounded-full bg-sunken" />
          </div>
          <div className="mt-3 h-4 w-2/3 rounded bg-subtle" />
        </div>
      ))}
    </div>
  );
}

// One status language (design system): tone from the status code.
export type Tone = "success" | "warning" | "danger" | "info" | "neutral";
const TONE_BY_STATUS: Record<string, Tone> = {
  new: "warning",
  draft: "warning",
  pending: "warning",
  in_progress: "info",
  completed: "success",
  approved: "success",
  overdue: "danger",
  failed: "danger",
  open: "neutral",
  void: "neutral",
  cancelled: "neutral",
};
export const toneOf = (status: string): Tone => TONE_BY_STATUS[status] ?? "neutral";

const CHIP: Record<Tone, string> = {
  success: "bg-success-bg text-success",
  warning: "bg-warning-bg text-warning",
  danger: "bg-danger-bg text-danger",
  info: "bg-info-bg text-info",
  neutral: "bg-neutral-bg text-neutral",
};

// StatusChip: soft fill, tone text, a dot, and always the label.
export function Chip({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[15px] leading-5 font-semibold whitespace-nowrap ${CHIP[tone]}`}
    >
      <span aria-hidden="true" className="h-[7px] w-[7px] rounded-full bg-current" />
      {children}
    </span>
  );
}

export function StatusPill({ status, label }: { status: string; label: string }) {
  return <Chip tone={toneOf(status)}>{label}</Chip>;
}

// A grading keeps the colour stored on it (grading.hex_colour).
export function GradePill({ name, colour, className = "" }: { name: string; colour: string | null; className?: string }) {
  return (
    <span
      className={`inline-block shrink-0 rounded-[6px] px-2.5 py-0.5 text-[15px] leading-[22px] font-semibold text-white ${className}`}
      style={{ background: colour ?? "var(--ds-neutral-solid)" }}
    >
      {name}
    </span>
  );
}

// Record IDs (INC-414, PO-12) in IBM Plex Mono.
export function RecordId({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <span className={`font-mono text-caption font-semibold text-primary ${className}`}>{children}</span>;
}

// FieldListRow container: full width, white, divided rows.
export function FieldList({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <ul className={`m-enter divide-y divide-divider border-y border-border bg-card ${className}`}>{children}</ul>;
}

// FieldListRow: title and status on line one, LOCATION and time on line
// two, then whatever the list adds (who, a two-line note).
export function FieldListRow({
  href,
  title,
  trailing,
  location,
  time,
  chevron,
  leading,
  children,
}: {
  href?: string;
  title: React.ReactNode;
  // Status chip (or a time) beside the title.
  trailing?: React.ReactNode;
  location?: React.ReactNode;
  time?: React.ReactNode;
  chevron?: boolean;
  leading?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const body = (
    <>
      {leading}
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <span className="min-w-0 text-field-title font-semibold break-words">{title}</span>
          {trailing}
        </div>
        {(location || time) && (
          <div className="mt-1 flex justify-between gap-3 text-[15px] leading-5 text-muted">
            <span className="truncate font-semibold tracking-[0.03em] uppercase">{location}</span>
            {time && <span className="shrink-0 whitespace-nowrap">{time}</span>}
          </div>
        )}
        {children}
      </div>
      {chevron && <ChevronRightIcon className="h-5 w-5 shrink-0 text-faint" />}
    </>
  );
  const cls = "flex items-center gap-3.5 px-4 py-3.5";
  return (
    <li>
      {href ? (
        <Link href={href} className={`${cls} m-fade active:bg-hover`}>
          {body}
        </Link>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </li>
  );
}

// The second and later lines of a FieldListRow.
export function RowLine({ children, muted }: { children: React.ReactNode; muted?: boolean }) {
  return <div className={`mt-1.5 truncate text-field ${muted ? "text-muted" : ""}`}>{children}</div>;
}
export function RowNote({ children }: { children: React.ReactNode }) {
  return <div className="mt-1 line-clamp-2 text-field text-muted">{children}</div>;
}

// Small soft disc for an icon at the start of a row (Stock "Do" list).
export function SmallDisc({ children }: { children: React.ReactNode }) {
  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-soft-ink [&>svg]:h-6 [&>svg]:w-6">
      {children}
    </span>
  );
}

// The floating New button on list screens, above the tab bar.
export function NewButton({ href, label = "New" }: { href: string; label?: string }) {
  return (
    <Link
      href={href}
      className="fixed right-[max(1rem,calc(50%-224px))] bottom-[calc(96px+env(safe-area-inset-bottom))] z-20 flex h-14 items-center justify-center gap-1.5 rounded-full bg-primary pr-[22px] pl-[18px] text-field font-semibold text-on-primary shadow-dialog m-press active:bg-primary-hover"
    >
      <PlusIcon className="h-5 w-5" />
      {label}
    </Link>
  );
}

// Two or three linked views of one tab (Today / Instructions).
export function SegmentLinks({ items }: { items: { href: string; label: string; active: boolean }[] }) {
  return (
    <nav className="flex gap-2 overflow-x-auto px-4 pt-3 [scrollbar-width:none]">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={i.active ? "page" : undefined}
          className={`flex h-10 shrink-0 items-center rounded-full px-3.5 text-[15px] whitespace-nowrap m-fade ${
            i.active
              ? "border border-transparent bg-primary-soft font-semibold text-primary-soft-ink"
              : "border border-border bg-card font-medium text-ink"
          }`}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

// Label / value pairs on read-only detail screens.
export function DetailList({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="m-enter divide-y divide-divider border-y border-border bg-card">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 px-4 py-3">
          <dt className="shrink-0 text-[15px] leading-6 text-muted">{k}</dt>
          <dd className="min-w-0 text-right text-field break-words whitespace-pre-line">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
