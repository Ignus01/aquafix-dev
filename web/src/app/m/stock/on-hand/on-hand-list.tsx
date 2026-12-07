"use client";

import { useState } from "react";
import type { Option } from "@/lib/stock-manager/docs";
import type { OnHand } from "../../../admin/stock-manager/actions";
import { BanIcon } from "../../icons";
import { Chip, Empty, FieldList, FieldListRow, mInput, mLabel, Overline, RowLine } from "../../ui";

const plain = (n: number) => Number(n).toLocaleString("en-ZA", { maximumFractionDigits: 3 });
const todayIso = () => new Date().toISOString().slice(0, 10);

export function OnHandList({
  areas,
  items,
  onHand,
  initialArea,
  myKit,
}: {
  areas: Option[];
  items: Option[];
  onHand: OnHand[];
  initialArea: string;
  myKit: string | null;
}) {
  const [area, setArea] = useState(initialArea);
  const itemName = new Map(items.map((o) => [o.value, o.label]));
  const rows = onHand
    .filter((r) => r.storage_area_id === area && r.qty !== 0)
    .sort((a, b) => (itemName.get(a.item_id) ?? "").localeCompare(itemName.get(b.item_id) ?? ""));
  // My kit first, then the rest by name.
  const ordered = [...areas].sort((a, b) => Number(b.value === myKit) - Number(a.value === myKit) || a.label.localeCompare(b.label));

  return (
    <div className="flex-1">
      <div className="px-4 pt-4">
        <label htmlFor="area" className={mLabel}>
          Storage area
        </label>
        <select id="area" className={mInput} value={area} onChange={(e) => setArea(e.target.value)}>
          <option value="">Select…</option>
          {ordered.map((a) => (
            <option key={a.value} value={a.value}>
              {a.value === myKit ? `My kit — ${a.label}` : a.label}
            </option>
          ))}
        </select>
      </div>
      {!area ? (
        <Empty icon={<BanIcon />}>Choose a storage area</Empty>
      ) : rows.length === 0 ? (
        <Empty icon={<BanIcon />}>Nothing in stock here</Empty>
      ) : (
        <>
          <Overline>{rows.length === 1 ? "1 item" : `${rows.length} items`}</Overline>
          <FieldList>
            {rows.map((r) => (
              <FieldListRow
                key={r.item_id}
                title={itemName.get(r.item_id) ?? "—"}
                trailing={
                  <span className={`shrink-0 text-field-title font-semibold tabular-nums ${r.qty < 0 ? "text-danger" : ""}`}>{plain(r.qty)}</span>
                }
              >
                {r.next_expiry &&
                  (r.next_expiry < todayIso() ? (
                    <div className="mt-1.5">
                      <Chip tone="danger">Expired {r.next_expiry}</Chip>
                    </div>
                  ) : (
                    <RowLine muted>
                      <span className="text-[15px]">Next expiry {r.next_expiry}</span>
                    </RowLine>
                  ))}
              </FieldListRow>
            ))}
          </FieldList>
        </>
      )}
    </div>
  );
}
