"use client";

import { useMemo, useState } from "react";
import type { AssetOption } from "@/lib/inspections/types";
import { SearchBox } from "../../../components";
import { shortDateTime } from "../../../format";
import { BanIcon, PinIcon } from "../../../icons";
import { Empty, FieldList, FieldListRow, Overline, RecordId, RowLine } from "../../../ui";

type Row = AssetOption & { last_inspection_date: string | null };

export function AssetPicker({
  location,
  assets,
  timeZone,
  instruction,
}: {
  location: { id: string; name: string };
  assets: Row[];
  timeZone: string;
  instruction: string | null;
}) {
  const [query, setQuery] = useState("");
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? assets.filter((a) => [a.name, a.code, a.asset_type.name].some((s) => s.toLowerCase().includes(q)))
      : assets;
  }, [assets, query]);

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex items-center gap-2 px-4 pt-4 text-[15px] font-semibold tracking-[0.03em] text-muted uppercase">
        <PinIcon className="h-4 w-4 shrink-0" />
        <span className="truncate">{location.name}</span>
      </div>
      <SearchBox value={query} onChange={setQuery} placeholder="Search asset or asset type" />
      <Overline>Select asset</Overline>
      {rows.length === 0 ? (
        <Empty icon={<BanIcon />}>No assets found</Empty>
      ) : (
        <FieldList>
          {rows.map((a) => (
            <FieldListRow
              key={a.id}
              href={`/m/inspections/capture?asset=${a.id}${instruction ? `&instruction=${instruction}` : ""}`}
              title={a.name}
              trailing={<RecordId className="pt-1">{a.code}</RecordId>}
              location={a.asset_type.name}
              chevron
            >
              <RowLine muted>
                <span className="text-[15px]">
                  {a.last_inspection_date ? `Last inspected ${shortDateTime(a.last_inspection_date, timeZone)}` : "Not inspected yet"}
                </span>
              </RowLine>
            </FieldListRow>
          ))}
        </FieldList>
      )}
    </div>
  );
}
