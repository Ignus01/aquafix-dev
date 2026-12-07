// Shared class strings for the admin design system. Colours are semantic
// tokens (design/tokens.mjs), so every recipe works in light and dark.
// See design/README.md for when to use which.

export const inputClass =
  "w-full rounded-control border border-border-strong bg-card px-3 text-sm text-ink outline-none transition-[border-color,box-shadow] placeholder:text-faint focus:border-primary focus:ring-3 focus:ring-primary/20 h-[42px] disabled:border-border disabled:bg-sunken disabled:text-muted aria-invalid:border-danger";

// Compact variant for inputs inside table cells.
export const cellInputClass =
  "w-full rounded-control border border-border bg-card px-2 text-sm text-ink outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 h-[34px] disabled:border-transparent disabled:bg-transparent disabled:text-ink";

export const primaryButtonClass =
  "h-[40px] rounded-control bg-primary px-4 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-60";

export const secondaryButtonClass =
  "h-[40px] rounded-control border border-border bg-card px-4 text-sm font-medium text-ink transition-colors hover:bg-ink/[.03] disabled:opacity-60";

// Destructive confirm (Delete, Void). Pair with a confirmation dialog.
export const dangerButtonClass =
  "h-[40px] rounded-control bg-danger-solid px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60";

// Low-emphasis action in toolbars and dialogs.
export const ghostButtonClass =
  "h-[40px] rounded-control px-4 text-sm font-medium text-muted transition-colors hover:bg-ink/[.04] hover:text-ink disabled:opacity-60";

export const smallPrimaryButtonClass =
  "flex h-[32px] items-center gap-1.5 rounded-control bg-primary px-3 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-60";

export const sectionHeadingClass =
  "text-[11px] font-semibold tracking-wider text-muted uppercase";

export const labelClass = "text-xs font-medium text-muted";

export const tableHeadCellClass =
  "px-3 py-2 text-left text-[11px] font-semibold tracking-wider text-muted uppercase whitespace-nowrap";

export const linkButtonClass =
  "text-xs font-semibold text-primary hover:text-primary-hover disabled:opacity-60";

export const dangerLinkButtonClass =
  "text-xs font-semibold text-danger hover:opacity-80 disabled:opacity-60";
