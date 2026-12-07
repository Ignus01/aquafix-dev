"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { SearchBox } from "../../components";
import { PinIcon } from "../../icons";
import { mList } from "../../ui";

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
    <div className="flex flex-1 flex-col pb-6">
      <h2 className="mx-5 mt-3 mb-2 text-field-meta font-semibold text-muted">Select Location</h2>
      <SearchBox value={query} onChange={setQuery} placeholder="Search Location" />
      <ul className={mList}>
        {rows.map((l) => (
          <li key={l.id}>
            <Link
              href={`/m/inspections/new/${l.id}${instruction ? `?instruction=${instruction}` : ""}`}
              className="flex items-center gap-4 px-4 py-4 text-field active:bg-primary-soft"
            >
              <PinIcon className="h-5 w-5 shrink-0" />
              {l.name}
            </Link>
          </li>
        ))}
        {rows.length === 0 && <li className="px-4 py-6 text-[18px] text-muted">No locations found.</li>}
      </ul>
    </div>
  );
}
