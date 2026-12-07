"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { ActivityListRow } from "@/lib/inspections/types";
import { SearchBox } from "../components";
import { shortDateTime } from "../format";
import { BanIcon, PinIcon, PlusIcon } from "../icons";
import { Empty, mFab, mList, mListRow } from "../ui";

export function InspectionOverview({ activities, timeZone }: { activities: ActivityListRow[]; timeZone: string }) {
  const [query, setQuery] = useState("");
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return activities;
    return activities.filter((a) =>
      [a.asset.location.name, a.asset.name, a.asset.asset_type.name].some((s) => s.toLowerCase().includes(q)),
    );
  }, [activities, query]);

  return (
    <div className="flex flex-1 flex-col">
      <SearchBox value={query} onChange={setQuery} placeholder="Site, asset or type" />
      {rows.length === 0 ? (
        <Empty icon={<BanIcon className="h-6 w-6 shrink-0" />}>No Inspections Have Been Taken Today</Empty>
      ) : (
        <ul className={`${mList} mb-24`}>
          {rows.map((a) => (
            <li key={a.id}>
              <Link href={`/m/inspections/capture?activity=${a.legacy_uid}`} className={mListRow}>
                <div>
                  <div className="flex items-center gap-1 text-[14px] font-medium text-muted">
                    <PinIcon className="h-3.5 w-3.5 shrink-0" />
                    <span className="min-w-0 flex-1 truncate">{a.asset.location.name}</span>
                    <span className="shrink-0 font-normal">{shortDateTime(a.inspection_date, timeZone)}</span>
                  </div>
                  <div className="mt-0.5 line-clamp-2 text-field leading-snug font-semibold">{a.asset.name}</div>
                  <div className="text-field-meta text-muted">{a.asset.asset_type.name}</div>
                  {a.grading && (
                    // Grading colours come from the database and are drawn as-is.
                    <span
                      className="mt-2 inline-block rounded-full px-2.5 py-0.5 text-[14px] font-semibold text-white"
                      style={{ background: a.grading.hex_colour ?? "#6b7280" }}
                    >
                      {a.grading.name}
                    </span>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link href="/m/inspections/new" className={mFab}>
        <PlusIcon className="h-5 w-5" />
        New
      </Link>
    </div>
  );
}
