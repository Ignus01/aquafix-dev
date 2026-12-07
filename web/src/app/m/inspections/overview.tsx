"use client";

import { useMemo, useState } from "react";
import type { ActivityListRow } from "@/lib/inspections/types";
import { SearchBox } from "../components";
import { shortDateTime } from "../format";
import { BanIcon } from "../icons";
import { Empty, FieldList, FieldListRow, GradePill, NewButton, Overline, RowLine, SegmentLinks } from "../ui";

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
      <SearchBox value={query} onChange={setQuery} placeholder="Location, asset or asset type" />
      <SegmentLinks
        items={[
          { href: "/m/inspections", label: `Today · ${activities.length}`, active: true },
          { href: "/m/instructions", label: "Instructions", active: false },
        ]}
      />
      <Overline>Taken today</Overline>
      {rows.length === 0 ? (
        <Empty icon={<BanIcon />}>No inspections have been taken today</Empty>
      ) : (
        <FieldList className="mb-24">
          {rows.map((a) => (
            <FieldListRow
              key={a.id}
              href={`/m/inspections/capture?activity=${a.legacy_uid}`}
              title={a.asset.name}
              trailing={<span className="shrink-0 pt-0.5 text-[15px] leading-6 whitespace-nowrap text-muted">{shortDateTime(a.inspection_date, timeZone)}</span>}
              location={a.asset.location.name}
            >
              <RowLine>{a.asset.asset_type.name}</RowLine>
              {a.grading && <GradePill className="mt-2" name={a.grading.name} colour={a.grading.hex_colour} />}
            </FieldListRow>
          ))}
        </FieldList>
      )}
      <NewButton href="/m/inspections/new" />
    </div>
  );
}
