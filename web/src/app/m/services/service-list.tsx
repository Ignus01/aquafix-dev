"use client";

import { useMemo, useState } from "react";
import { SERVICE_TYPE_LABELS, type ServiceListRow } from "@/lib/services/types";
import { SearchBox } from "../components";
import { shortDate } from "../format";
import { BanIcon } from "../icons";
import { Empty, FieldList, FieldListRow, Overline, RecordId, RowLine, StatusPill } from "../ui";

export function ServiceList({ services, timeZone }: { services: ServiceListRow[]; timeZone: string }) {
  const [query, setQuery] = useState("");
  const [now] = useState(() => Date.now());
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? services.filter((s) =>
          [s.asset.name, s.asset.code, SERVICE_TYPE_LABELS[s.service_type], s.supplier?.name ?? ""].some((v) =>
            v.toLowerCase().includes(q),
          ),
        )
      : services;
  }, [services, query]);

  return (
    <div className="flex flex-1 flex-col">
      <SearchBox value={query} onChange={setQuery} placeholder="Asset, type or supplier" />
      <Overline>Open services</Overline>
      {rows.length === 0 ? (
        <Empty icon={<BanIcon />}>No open services</Empty>
      ) : (
        <FieldList>
          {rows.map((s) => {
            const overdue = new Date(s.due_date).getTime() < now;
            return (
              <FieldListRow
                key={s.id}
                href={`/m/services/${s.reference}`}
                title={s.asset.name}
                trailing={overdue ? <StatusPill status="overdue" label="Overdue" /> : <StatusPill status="open" label="Open" />}
                location={SERVICE_TYPE_LABELS[s.service_type]}
                time={`Due ${shortDate(s.due_date, timeZone)}`}
              >
                <RowLine muted>
                  <RecordId>{s.asset.code}</RecordId>
                  {s.supplier ? ` · ${s.supplier.name}` : ""}
                </RowLine>
              </FieldListRow>
            );
          })}
        </FieldList>
      )}
    </div>
  );
}
