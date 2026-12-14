import {
  INSTRUCTION_STATUS_LABELS,
  REVIEW_STATUS_LABELS,
  type GradingBadgeData,
  type InstructionStatus,
  type ReviewStatus,
} from "@/lib/inspections/types";
import { GradingDot } from "../inspection-setup/grading-dot";
import { STATUS_TONE, StatusChip } from "../status-chip";

// Masterdata.SNIP_Grading: the grading's colour and name.
export function GradingBadge({ grading }: { grading: GradingBadgeData | null }) {
  if (!grading) return <span className="text-muted">—</span>;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-ink">
      <GradingDot colour={grading.hex_colour} />
      {grading.name}
    </span>
  );
}

export function InstructionStatusBadge({ status }: { status: InstructionStatus }) {
  return <StatusChip tone={STATUS_TONE[status]}>{INSTRUCTION_STATUS_LABELS[status]}</StatusChip>;
}

// A cumulative reading sent to admin (Work → Sent to admin).
const REVIEW_TONE = { pending: "warning", approved: "success", rejected: "danger" } as const;

export function ReviewStatusChip({ status, size }: { status: ReviewStatus; size?: "sm" | "md" }) {
  return (
    <StatusChip tone={REVIEW_TONE[status]} size={size}>
      {REVIEW_STATUS_LABELS[status]}
    </StatusChip>
  );
}

// `{completed} / {total}` with a thin bar.
export function Progress({ done, total }: { done: number; total: number }) {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-neutral-bg">
        <span
          className={`block h-full rounded-full ${done === total && total > 0 ? "bg-success" : "bg-primary"}`}
          style={{ width: `${pct}%` }}
        />
      </span>
      <span className="text-[13px] text-ink tabular-nums">
        {done} / {total}
      </span>
    </span>
  );
}

export function YesNo({ value }: { value: boolean }) {
  return <span className={value ? "text-ink" : "text-muted"}>{value ? "Yes" : "No"}</span>;
}
