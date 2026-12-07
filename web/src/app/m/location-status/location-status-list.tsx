"use client";

import { useMemo, useState } from "react";
import type { LocationStatusRow } from "@/lib/incidents/types";
import { SearchBox } from "../components";
import { BanIcon } from "../icons";
import { Card, Chip, Empty, FieldList, FieldListRow, Overline, RowLine } from "../ui";

export function LocationStatusList({ locations }: { locations: LocationStatusRow[] }) {
  const [query, setQuery] = useState("");
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? locations.filter((l) => l.name.toLowerCase().includes(q)) : locations;
  }, [locations, query]);
  const on = locations.filter((l) => l.is_operational).length;
  const off = locations.length - on;
  const offRows = rows.filter((l) => !l.is_operational);
  const onRows = rows.filter((l) => l.is_operational);

  // Off sites link to Incidents (an open incident is what turns a site off).
  const row = (l: LocationStatusRow) => (
    <FieldListRow
      key={l.location_id}
      href="/m/incidents"
      title={l.name}
      trailing={l.is_operational ? <Chip tone="success">On</Chip> : <Chip tone="danger">Off</Chip>}
      chevron
    >
      {!l.is_operational && l.open_disabling_incident_count > 0 && (
        <RowLine muted>
          {l.open_disabling_incident_count} open {l.open_disabling_incident_count === 1 ? "incident" : "incidents"}
        </RowLine>
      )}
    </FieldListRow>
  );

  return (
    <div className="flex flex-1 flex-col">
      {locations.length > 0 && (
        <div className="m-enter px-4 pt-4">
          <Card className="p-4">
            <div className="text-title font-semibold">
              {on} of {locations.length} operational
            </div>
            <div className="mt-3 mb-2 flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
              {on > 0 && <i className="bg-success-solid" style={{ flex: on }} />}
              {off > 0 && <i className="bg-danger-solid" style={{ flex: off }} />}
            </div>
            <div className="flex justify-between text-caption text-muted">
              <span>{on} on</span>
              <span>{off} off</span>
            </div>
          </Card>
        </div>
      )}
      <SearchBox value={query} onChange={setQuery} placeholder="Search location" />
      {rows.length === 0 && <Empty icon={<BanIcon />}>No locations found</Empty>}
      {offRows.length > 0 && (
        <>
          <Overline>Not operational</Overline>
          <FieldList>{offRows.map(row)}</FieldList>
        </>
      )}
      {onRows.length > 0 && (
        <>
          <Overline>Operational</Overline>
          <FieldList>{onRows.map(row)}</FieldList>
        </>
      )}
    </div>
  );
}
