"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { LocationStatusRow } from "@/lib/incidents/types";
import { SearchBox } from "../components";
import { TagsIcon } from "../icons";
import { Section, mCard, mList } from "../ui";

export function LocationStatusList({ locations }: { locations: LocationStatusRow[] }) {
  const [query, setQuery] = useState("");
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? locations.filter((l) => l.name.toLowerCase().includes(q)) : locations;
  }, [locations, query]);

  const off = rows.filter((l) => !l.is_operational);
  const on = rows.filter((l) => l.is_operational);
  const total = locations.length;
  const onCount = locations.filter((l) => l.is_operational).length;

  const row = (l: LocationStatusRow) => (
    <li key={l.location_id} className="flex items-center gap-3 px-4 py-3">
      {/* Status dot with a soft halo; the word is said too, not only colour. */}
      <span
        aria-hidden="true"
        className={`h-2.5 w-2.5 shrink-0 rounded-full ${l.is_operational ? "bg-success ring-4 ring-success-bg" : "bg-danger ring-4 ring-danger-bg"}`}
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-field font-semibold">{l.name}</span>
        <span className={`text-[14px] ${l.is_operational ? "text-muted" : "font-medium text-danger"}`}>
          {l.is_operational ? "On" : "Off"}
        </span>
      </span>
      <Link
        href="/m/incidents"
        aria-label={`Incidents for ${l.name}`}
        className="flex h-11 w-11 items-center justify-center rounded-full text-primary active:bg-primary-soft"
      >
        <TagsIcon className="h-5 w-5" />
      </Link>
    </li>
  );

  return (
    <div className="flex flex-1 flex-col pb-4">
      <div className={`${mCard} mx-4 mt-2 p-4`}>
        <div className="flex items-baseline justify-between">
          <b className="text-title font-bold">
            {onCount} of {total}
          </b>
          <span className="text-[14px] text-muted">operational</span>
        </div>
        <div className="mt-2.5 mb-1.5 flex h-2 gap-0.5 overflow-hidden rounded-full bg-divider" aria-hidden="true">
          {onCount > 0 && <i className="bg-success" style={{ flex: onCount }} />}
          {total - onCount > 0 && <i className="bg-danger" style={{ flex: total - onCount }} />}
        </div>
        <div className="flex justify-between text-[14px] text-muted">
          <span>{onCount} on</span>
          <span>{total - onCount} off</span>
        </div>
      </div>
      <SearchBox value={query} onChange={setQuery} placeholder="Search Location" />
      {off.length > 0 && (
        <>
          <Section>Not operational</Section>
          <ul className={mList}>{off.map(row)}</ul>
        </>
      )}
      {on.length > 0 && (
        <>
          <Section>Operational</Section>
          <ul className={mList}>{on.map(row)}</ul>
        </>
      )}
      {rows.length === 0 && <p className="px-5 py-6 text-[18px] text-muted">No locations found.</p>}
    </div>
  );
}
