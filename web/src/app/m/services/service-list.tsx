"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { SERVICE_TYPE_LABELS, type ServiceListRow } from "@/lib/services/types";
import { SearchBox } from "../components";
import { shortDate } from "../format";
import { BanIcon, ChevronRightIcon } from "../icons";
import { Empty, mList, mListRow } from "../ui";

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
    <div className="flex flex-1 flex-col pb-4">
      <SearchBox value={query} onChange={setQuery} placeholder="Search Asset, Type or Supplier" />
      {rows.length === 0 ? (
        <Empty icon={<BanIcon className="h-6 w-6 shrink-0" />}>No open services</Empty>
      ) : (
        <ul className={mList}>
          {rows.map((s) => {
            const overdue = new Date(s.due_date).getTime() < now;
            return (
              <li key={s.id}>
                <Link href={`/m/services/${s.reference}`} className={`${mListRow} flex items-center gap-3`}>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-field font-semibold">{s.asset.name}</div>
                    <div className="text-field-meta text-muted">
                      {SERVICE_TYPE_LABELS[s.service_type]}
                      {s.supplier ? ` · ${s.supplier.name}` : ""}
                    </div>
                    <div className={`mt-0.5 text-field-meta ${overdue ? "font-semibold text-danger" : "text-muted"}`}>
                      Due {shortDate(s.due_date, timeZone)}
                    </div>
                  </div>
                  <ChevronRightIcon className="h-5 w-5 shrink-0 text-muted" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
