import { requireRole } from "@/lib/auth";
import { INSPECTION_WRITERS } from "@/lib/inspections/permissions";
import { INSTRUCTION_STATUS_LABELS } from "@/lib/inspections/types";
import { getAppTimeZone, listMyOpenInstructions } from "../../admin/inspections/actions";
import { shortDate } from "../format";
import { ClipboardCheckIcon } from "../icons";
import { Empty, FieldList, FieldListRow, Header, Overline, RowLine, RowNote, SegmentLinks, StatusPill } from "../ui";

export const metadata = { title: "Instructions · AquaFix" };

// Instruction_Overview (PWA): my open instructions, by due date.
export default async function InstructionsPage() {
  await requireRole(INSPECTION_WRITERS);
  const [instructions, timeZone] = await Promise.all([listMyOpenInstructions(), getAppTimeZone()]);
  const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(d);
  const today = day(new Date());

  return (
    <>
      <Header title="Inspections" />
      <SegmentLinks
        items={[
          { href: "/m/inspections", label: "Today", active: false },
          { href: "/m/instructions", label: `Instructions · ${instructions.length}`, active: true },
        ]}
      />
      <Overline>Assigned to me</Overline>
      {instructions.length === 0 ? (
        <Empty icon={<ClipboardCheckIcon />}>No open instructions</Empty>
      ) : (
        <FieldList>
          {instructions.map((i) => {
            const due = day(new Date(i.required_completed_date));
            const overdue = due < today;
            return (
              <FieldListRow
                key={i.id}
                href={`/m/instructions/${i.legacy_uid}`}
                title={i.name}
                trailing={
                  overdue ? <StatusPill status="overdue" label="Overdue" /> : <StatusPill status={i.status} label={INSTRUCTION_STATUS_LABELS[i.status]} />
                }
                time={due === today ? "Due today" : `Due ${shortDate(i.required_completed_date, timeZone)}`}
                location={`${i.nr_completed} / ${i.nr_of_allocations} done`}
              >
                {i.comment && <RowNote>{i.comment}</RowNote>}
                <RowLine muted>
                  <span className="sr-only">Instruction </span>
                  <span className="font-mono text-caption font-semibold text-primary">{i.legacy_uid}</span>
                </RowLine>
              </FieldListRow>
            );
          })}
        </FieldList>
      )}
    </>
  );
}
