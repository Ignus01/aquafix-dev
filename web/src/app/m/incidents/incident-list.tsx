"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { isSameDay } from "@/lib/incidents/format";
import { STATUS_LABELS, type IncidentListRow } from "@/lib/incidents/types";
import { SearchBox } from "../components";
import { shortDateTime } from "../format";
import { BanIcon, ClockIcon, CommentIcon, FileIcon, PlusIcon, UserIcon } from "../icons";
import { Empty, StatusPill } from "../ui";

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

  return (
    <div className="flex flex-1 flex-col">
      <SearchBox value={query} onChange={setQuery} placeholder="Search Location, Incident Type or Comment" />
      <div className="flex items-center justify-between px-4 pb-1">
        <label className="flex min-h-12 items-center gap-3 px-1 text-field">
          <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} className="h-6 w-6 accent-primary" />
          Only my incidents
        </label>
        <span className="text-[15px] text-muted">{rows.length} shown</span>
      </div>
      {rows.length === 0 ? (
        <Empty icon={<BanIcon className="h-6 w-6 shrink-0" />}>No incidents</Empty>
      ) : (
        <ul className={canCreate ? "pb-24" : undefined}>
          {rows.map((i) => (
            <li key={i.id} className="border-b border-border bg-card">
              {/* What, where and how far along first; who and the note after. */}
              <Link href={`/m/incidents/${i.reference}`} className="block px-4 py-3.5 active:bg-hover">
                <div className="flex items-start justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2.5 text-field-title font-semibold">
                    <FileIcon className="h-5 w-5 shrink-0 text-muted" />
                    <span className="truncate">{i.incident_type.name}</span>
                  </span>
                  <StatusPill status={i.status} label={STATUS_LABELS[i.status]} />
                </div>
                <div className="mt-1 flex items-center justify-between gap-3 text-[15px] text-muted">
                  <span className="truncate font-semibold tracking-wide uppercase">{i.location.name}</span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <ClockIcon className="h-4 w-4" />
                    {shortDateTime(i.incident_date, timeZone)}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-2.5 text-field">
                  <UserIcon className="h-5 w-5 shrink-0 text-muted" />
                  <span className="truncate">{i.created_by_name ?? "—"}</span>
                </div>
                {i.comment && (
                  <div className="mt-1.5 flex items-start gap-2.5 text-field leading-snug text-muted">
                    <CommentIcon className="mt-1 h-5 w-5 shrink-0" />
                    <span className="line-clamp-2">{i.comment}</span>
                  </div>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {canCreate && (
        <Link
          href="/m/incidents/new"
          className="fixed right-[max(1rem,calc(50%-224px))] bottom-[calc(84px+env(safe-area-inset-bottom))] z-20 flex h-[56px] items-center justify-center gap-1.5 rounded-full bg-primary px-6 text-[19px] font-semibold text-on-primary shadow-dialog transition active:scale-95"
        >
          <PlusIcon className="h-5 w-5" />
          New
        </Link>
      )}
    </div>
  );
}
