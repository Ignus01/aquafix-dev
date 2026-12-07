// The one status chip of the design system (design/README.md, "Status").
// A tone picks the colours; the same tones drive the /m PWA and the native
// app, so a status looks the same everywhere. Colour is never the only
// signal: every chip carries its label.

export type Tone = "neutral" | "info" | "success" | "warning" | "danger" | "primary";

export const TONE_CLASSES: Record<Tone, { chip: string; dot: string }> = {
  neutral: { chip: "bg-neutral-bg text-neutral", dot: "bg-neutral" },
  info: { chip: "bg-info-bg text-info", dot: "bg-info" },
  success: { chip: "bg-success-bg text-success", dot: "bg-success" },
  warning: { chip: "bg-warning-bg text-warning", dot: "bg-warning" },
  danger: { chip: "bg-danger-bg text-danger", dot: "bg-danger" },
  primary: { chip: "bg-primary-soft text-primary-soft-ink", dot: "bg-primary" },
};

// Database status values → tone. Mirrors statusTone in design/tokens.mjs.
export const STATUS_TONE: Record<string, Tone> = {
  new: "warning",
  draft: "warning",
  open: "neutral",
  in_progress: "info",
  pending: "warning",
  overdue: "danger",
  completed: "success",
  approved: "success",
  void: "neutral",
  cancelled: "neutral",
  failed: "danger",
};

export function StatusChip({
  tone,
  children,
  dot = true,
  size = "sm",
}: {
  tone: Tone;
  children: React.ReactNode;
  dot?: boolean;
  size?: "sm" | "md";
}) {
  const t = TONE_CLASSES[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold whitespace-nowrap ${t.chip} ${
        size === "md" ? "px-3 py-1 text-sm" : "px-2.5 py-0.5 text-xs"
      }`}
    >
      {dot && <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${t.dot}`} />}
      {children}
    </span>
  );
}
