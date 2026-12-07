"use client";

import { useMemo, useState } from "react";
import { isSameDay } from "@/lib/incidents/format";
import { STATUS_LABELS, type IncidentListRow } from "@/lib/incidents/types";
import { SearchBox } from "../components";
import { shortDateTime } from "../format";
import { BanIcon } from "../icons";
import { Empty, FieldList, FieldListRow, NewButton, Overline, RecordId, RowLine, RowNote, StatusPill } from "../ui";

export function IncidentList({
  incidents,
  timeZone,
  userId,
  canCreate,
  mineByDefault,
}: {
  incidents: IncidentListRow[];
  timeZone: string;
  userId: string | null;
  canCreate: boolean;
  mineByDefault: boolean;
}) {
  const [query, setQuery] = useState("");
  const [mine, setMine] = useState(mineByDefault);
  const [now] = useState(() => new Date());

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return incidents.filter((i) => {
      if (i.status === "completed" && !isSameDay(i.created_at, now, timeZone)) return false;
      if (mine && i.created_by !== userId) return false;
      if (!q) return true;
      return [i.location.name, i.incident_type.name, i.comment].some((s) => s.toLowerCase().includes(q));
    });
  }, [incidents, query, mine, userId, now, timeZone]);

  const seg = (on: boolean) =>
    `flex h-10 shrink-0 items-center rounded-full px-3.5 text-[15px] whitespace-nowrap m-fade ${
      on ? "border border-transparent bg-primary-soft font-semibold text-primary-soft-ink" : "border border-border bg-card font-medium text-ink"
    }`;

  return (
    <div className="flex flex-1 flex-col">
      <SearchBox value={query} onChange={setQuery} placeholder="Location, incident type or comment" />
      <div className="flex items-center gap-2 px-4 pt-3" role="group" aria-label="Whose incidents">
        <button type="button" aria-pressed={!mine} onClick={() => setMine(false)} className={seg(!mine)}>
          All
        </button>
        <button type="button" aria-pressed={mine} onClick={() => setMine(true)} className={seg(mine)}>
          Only mine
        </button>
        <span className="ml-auto text-caption text-muted">{rows.length} shown</span>
      </div>
      <Overline>Today and open</Overline>
      {rows.length === 0 ? (
        <Empty icon={<BanIcon />}>No incidents</Empty>
      ) : (
        <FieldList className={canCreate ? "mb-24" : undefined}>
          {rows.map((i) => (
            <FieldListRow
              key={i.id}
              href={`/m/incidents/${i.reference}`}
              title={i.incident_type.name}
              trailing={<StatusPill status={i.status} label={STATUS_LABELS[i.status]} />}
              location={i.location.name}
              time={shortDateTime(i.incident_date, timeZone)}
            >
              <RowLine>
                {i.created_by_name ?? "—"} · <RecordId>{i.reference}</RecordId>
              </RowLine>
              {i.comment && <RowNote>{i.comment}</RowNote>}
            </FieldListRow>
          ))}
        </FieldList>
      )}
      {canCreate && <NewButton href="/m/incidents/new" />}
    </div>
  );
}
