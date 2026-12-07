import { STATUS_TONE, StatusChip } from "../status-chip";
import { SERVICE_TYPE_LABELS, type ServiceType } from "@/lib/services/types";

export function ServiceTypeBadge({ type }: { type: ServiceType }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${
        type === "repair" ? "bg-warning-bg text-warning" : "bg-primary-soft text-primary-soft-ink"
      }`}
    >
      {SERVICE_TYPE_LABELS[type]}
    </span>
  );
}

// Completed, Overdue (open and past its due date) or Open.
export function ServiceStatusBadge({ completed, overdue }: { completed: boolean; overdue: boolean }) {
  const status = completed ? "completed" : overdue ? "overdue" : "open";
  return (
    <StatusChip tone={STATUS_TONE[status]}>{completed ? "Completed" : overdue ? "Overdue" : "Open"}</StatusChip>
  );
}
