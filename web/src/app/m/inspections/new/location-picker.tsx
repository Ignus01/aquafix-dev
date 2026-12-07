"use client";

import { useMemo, useState } from "react";
import { SearchBox } from "../../components";
import { BanIcon, PinIcon } from "../../icons";
import { Empty, FieldList, FieldListRow, Overline } from "../../ui";

export function LocationPicker({
  locations,
  instruction,
}: {
  locations: { id: string; name: string }[];
  instruction: string | null;
}) {
  const [query, setQuery] = useState("");
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? locations.filter((l) => l.name.toLowerCase().includes(q)) : locations;
  }, [locations, query]);

  return (
    <div className="flex flex-1 flex-col">
      <SearchBox value={query} onChange={setQuery} placeholder="Search location" />
      <Overline>Select location</Overline>
      {rows.length === 0 ? (
        <Empty icon={<BanIcon />}>No locations found</Empty>
      ) : (
        <FieldList>
          {rows.map((l) => (
            <FieldListRow
              key={l.id}
              href={`/m/inspections/new/${l.id}${instruction ? `?instruction=${instruction}` : ""}`}
              leading={<PinIcon className="h-5 w-5 shrink-0 text-muted" />}
              title={l.name}
              chevron
            />
          ))}
        </FieldList>
      )}
    </div>
  );
}
