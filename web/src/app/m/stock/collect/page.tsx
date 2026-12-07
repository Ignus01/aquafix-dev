import { requireRole } from "@/lib/auth";
import { docNumber } from "@/lib/stock-manager/docs";
import { STOCK_DOC_RIGHTS } from "@/lib/stock-manager/permissions";
import { getOptions, listCollectable } from "../../../admin/stock-manager/actions";
import { formatQty } from "../../../admin/stock-manager/format";
import { BanIcon } from "../../icons";
import { Chip, Empty, FieldList, FieldListRow, Header, RecordId, RowNote } from "../../ui";
import { AutoRefresh } from "./auto-refresh";

export const metadata = { title: "Collect · AquaFix" };

// MWTS spec R3: open purchase orders to collect — the ones the office
// assigned to me first, then the unassigned ones any technician can collect.
export default async function CollectListPage() {
  await requireRole(STOCK_DOC_RIGHTS.intakes.create);
  const [orders, options] = await Promise.all([listCollectable(), getOptions()]);
  const itemName = new Map(options.items.map((o) => [o.value, o.label]));
  const areaName = new Map(options.storageAreas.map((o) => [o.value, o.label]));
  const sorted = [...orders].sort((a, b) => Number(b.assigned_to_me) - Number(a.assigned_to_me) || a.reference - b.reference);

  return (
    <>
      <Header title="Collect" backHref="/m/stock" />
      <AutoRefresh />
      {sorted.length === 0 ? (
        <Empty icon={<BanIcon />}>Nothing to collect</Empty>
      ) : (
        <FieldList className="mt-4">
          {sorted.map((po) => {
            const from =
              po.collect_from === "STORAGE_AREA"
                ? areaName.get(po.collect_from_area_id ?? "") ?? "a storage area"
                : po.supplier_name;
            return (
              <FieldListRow
                key={po.id}
                href={`/m/stock/collect/${po.reference}`}
                title={<RecordId className="text-[17px]">{docNumber("purchase-orders", po.reference)}</RecordId>}
                trailing={po.assigned_to_me ? <Chip tone="success">For you</Chip> : <Chip tone="neutral">Anyone</Chip>}
                location={`From ${from}${po.order_alias ? ` · ${po.order_alias}` : ""}`}
                chevron
              >
                <RowNote>
                  {po.lines.map((l) => `${formatQty(l.qty_outstanding)} × ${itemName.get(l.item_id) ?? "—"}`).join(", ")}
                </RowNote>
              </FieldListRow>
            );
          })}
        </FieldList>
      )}
    </>
  );
}
