import { StatusChip } from "./status-chip";

export function StatusBadge({ active }: { active: boolean }) {
  return <StatusChip tone={active ? "success" : "neutral"}>{active ? "Active" : "Inactive"}</StatusChip>;
}
