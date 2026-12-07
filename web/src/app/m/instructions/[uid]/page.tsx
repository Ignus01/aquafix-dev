import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { INSPECTION_WRITERS } from "@/lib/inspections/permissions";
import { getAppTimeZone, getInstructionDetail } from "../../../admin/inspections/actions";
import { shortDate } from "../../format";
import { Card, Chip, FieldList, FieldListRow, Header, Overline, RecordId, RowLine } from "../../ui";

export const metadata = { title: "Instruction · AquaFix" };

// Instruction_View (PWA): tap an asset that isn't done yet to inspect it.
export default async function InstructionPage(props: PageProps<"/m/instructions/[uid]">) {
  await requireRole(INSPECTION_WRITERS);
  const { uid } = await props.params;
  const n = Number(uid);
  if (!Number.isInteger(n)) notFound();
  const [instruction, timeZone] = await Promise.all([getInstructionDetail(n), getAppTimeZone()]);
  if (!instruction) notFound();

  const allocations = [...instruction.allocations].sort(
    (a, b) =>
      Number(a.is_completed) - Number(b.is_completed) ||
      a.asset.location.name.localeCompare(b.asset.location.name) ||
      a.asset.name.localeCompare(b.asset.name),
  );

  return (
    <>
      <Header title="Instruction" backHref="/m/instructions" />
      <div className="m-enter px-4 pt-4">
        <Card className="p-4">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-field-title font-semibold">{instruction.name}</h2>
            <RecordId className="pt-1">{instruction.legacy_uid}</RecordId>
          </div>
          {instruction.comment && <p className="mt-1 text-field whitespace-pre-line text-muted">{instruction.comment}</p>}
          <p className="mt-3 border-t border-divider pt-3 text-[15px] text-muted">
            Due {shortDate(instruction.required_completed_date, timeZone)} · {instruction.nr_completed} /{" "}
            {instruction.nr_of_allocations} done
          </p>
        </Card>
      </div>
      <Overline>Assets</Overline>
      <FieldList>
        {allocations.map((a) => (
          <FieldListRow
            key={a.id}
            href={a.is_completed ? undefined : `/m/inspections/capture?asset=${a.asset.id}&instruction=${instruction.id}`}
            title={a.asset.name}
            trailing={a.is_completed ? <Chip tone="success">Done</Chip> : <Chip tone="info">Inspect</Chip>}
            location={a.asset.location.name}
          >
            <RowLine muted>{a.asset.asset_type.name}</RowLine>
          </FieldListRow>
        ))}
      </FieldList>
    </>
  );
}
