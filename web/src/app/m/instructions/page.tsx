import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { INSPECTION_WRITERS } from "@/lib/inspections/permissions";
import { getAppTimeZone, listMyOpenInstructions } from "../../admin/inspections/actions";
import { shortDate } from "../format";
import { ChevronRightIcon, ClipboardCheckIcon } from "../icons";
import { Empty, Header, mList, mListRow } from "../ui";

export const metadata = { title: "Instructions · AquaFix" };

// Instruction_Overview (PWA): my open instructions, by due date.
export default async function InstructionsPage() {
  await requireRole(INSPECTION_WRITERS);
  const [instructions, timeZone] = await Promise.all([listMyOpenInstructions(), getAppTimeZone()]);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());

  return (
    <>
      <Header title="Instructions" subtitle="Open, by due date" />
      <div className="flex-1 pt-2 pb-4">
        {instructions.length === 0 ? (
          <Empty icon={<ClipboardCheckIcon className="h-6 w-6 shrink-0" />}>No open instructions</Empty>
        ) : (
          <ul className={mList}>
            {instructions.map((i) => {
              const overdue = new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date(i.required_completed_date)) < today;
              return (
                <li key={i.id}>
                  <Link href={`/m/instructions/${i.legacy_uid}`} className={`${mListRow} flex items-center gap-3`}>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-field font-semibold">{i.name}</div>
                      {i.comment && <div className="truncate text-field-meta text-muted">{i.comment}</div>}
                      <div className="mt-1 flex items-center justify-between text-field-meta">
                        <span className={overdue ? "font-semibold text-danger" : "text-muted"}>
                          Due {shortDate(i.required_completed_date, timeZone)}
                        </span>
                        <span>
                          {i.nr_completed} / {i.nr_of_allocations} done
                        </span>
                      </div>
                    </div>
                    <ChevronRightIcon className="h-5 w-5 shrink-0 text-muted" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
