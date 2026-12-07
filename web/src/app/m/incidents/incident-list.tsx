"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { isSameDay } from "@/lib/incidents/format";
import { STATUS_LABELS, type IncidentListRow } from "@/lib/incidents/types";
import { SearchBox } from "../components";
import { shortDateTime } from "../format";
import { BanIcon, PinIcon, PlusIcon } from "../icons";
import { Empty, StatusPill, mFab, mList, mListRow } from "../ui";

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

  const chip = (on: boolean) =>
    `h-10 rounded-full border px-4 text-[15px] font-medium whitespace-nowrap ${
      on ? "border-ink bg-ink text-page" : "border-border bg-card text-ink active:bg-hover"
    }`;

  return (
    <div className="flex flex-1 flex-col">
      <SearchBox value={query} onChange={setQuery} placeholder="Location, type or comment" />
      {/* Same toggle as before ("Only my incidents"), drawn as filter chips. */}
      <div className="flex items-center gap-2 px-4 pb-3" role="group" aria-label="Show">
        <button type="button" aria-pressed={!mine} onClick={() => setMine(false)} className={chip(!mine)}>
          All
        </button>
        <button type="button" aria-pressed={mine} onClick={() => setMine(true)} className={chip(mine)}>
          Only mine
        </button>
        <span className="ml-auto text-[14px] text-muted">{rows.length} shown</span>
      </div>
      {rows.length === 0 ? (
        <Empty icon={<BanIcon className="h-6 w-6 shrink-0" />}>No incidents</Empty>
      ) : (
        <ul className={`${mList} ${canCreate ? "mb-24" : "mb-4"}`}>
          {rows.map((i) => (
            <li key={i.id}>
              {/* Where, what and how far along first; the note and who after. */}
              <Link href={`/m/incidents/${i.reference}`} className={mListRow}>
                <div>
                  <div className="flex items-center gap-1 text-[14px] font-medium text-muted">
                    <PinIcon className="h-3.5 w-3.5 shrink-0" />
                    <span className="min-w-0 flex-1 truncate">{i.location.name}</span>
                    <span className="shrink-0 font-normal">{shortDateTime(i.incident_date, timeZone)}</span>
                  </div>
                  <div className="mt-0.5 line-clamp-2 text-field leading-snug font-semibold">{i.incident_type.name}</div>
                  {i.comment && <p className="mt-0.5 line-clamp-2 text-field-meta text-muted">{i.comment}</p>}
                  <div className="mt-2 flex min-w-0 items-center gap-2">
                    <StatusPill status={i.status} label={STATUS_LABELS[i.status]} />
                    <span className="truncate text-[14px] text-muted">{i.created_by_name ?? "—"}</span>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {canCreate && (
        <Link href="/m/incidents/new" className={mFab}>
          <PlusIcon className="h-5 w-5" />
          Report
        </Link>
      )}
    </div>
  );
}
