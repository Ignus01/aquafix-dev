import { STATUS_TONE, StatusChip } from "../status-chip";
import type { InvoiceStatus } from "@/lib/billing/types";

const LABELS: Record<InvoiceStatus, string> = { draft: "Draft", approved: "Approved", void: "Void" };

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  return <StatusChip tone={STATUS_TONE[status]}>{LABELS[status]}</StatusChip>;
}
