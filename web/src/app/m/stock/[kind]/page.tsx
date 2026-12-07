import { notFound } from "next/navigation";
import { getCurrentUserRoles } from "@/lib/auth";
import { DOC_CONFIG, docNumber, isDocKind } from "@/lib/stock-manager/docs";
import { canDoc } from "@/lib/stock-manager/permissions";
import { getAppTimeZone } from "../../../admin/inspections/actions";
import { getOptions, listDocuments } from "../../../admin/stock-manager/actions";
import { shortDate, shortDateTime } from "../../format";
import { BanIcon } from "../../icons";
import { Empty, FieldList, FieldListRow, Header, NewButton, RecordId, RowNote } from "../../ui";

export const metadata = { title: "Stock · AquaFix" };

// The date column of each document type.
const DATE_KEY: Record<string, { key: string; time: boolean }> = {
  loads: { key: "load_date", time: false },
  transfers: { key: "transfer_date", time: true },
  "work-orders": { key: "order_date", time: true },
  "stock-takes": { key: "take_date", time: true },
};

export default async function StockListPage(props: PageProps<"/m/stock/[kind]">) {
  const { kind } = await props.params;
  if (!isDocKind(kind) || !DATE_KEY[kind]) notFound();
  const cfg = DOC_CONFIG[kind];

  const [docs, options, timeZone, roles] = await Promise.all([
    listDocuments(kind),
    getOptions(),
    getAppTimeZone(),
    getCurrentUserRoles(),
  ]);
  const areaName = new Map(options.storageAreas.map((o) => [o.value, o.label]));
  const siteName = new Map(options.sites.map((o) => [o.value, o.label]));
  const typeLabel = new Map(options.transferTypes.map((o) => [o.value, o.label]));
  const date = DATE_KEY[kind];

  return (
    <>
      <Header title={kind === "loads" ? "Intakes" : cfg.plural} backHref="/m/stock" />
      {docs.length === 0 ? (
        <Empty icon={<BanIcon />}>No {cfg.plural.toLowerCase()} yet</Empty>
      ) : (
        <FieldList className="mt-4 mb-24">
          {docs.map((d) => {
            const when = date.time ? shortDateTime(d[date.key], timeZone) : shortDate(d[date.key], timeZone);
            let subtitle = "";
            if (kind === "transfers") {
              subtitle = [
                typeLabel.get(d.transfer_type) ?? d.transfer_type,
                [areaName.get(d.from_storage_area_id), areaName.get(d.to_storage_area_id)].filter(Boolean).join(" → "),
              ]
                .filter(Boolean)
                .join(" · ");
            } else if (kind === "work-orders") {
              subtitle = [siteName.get(d.location_id), areaName.get(d.storage_area_id)].filter(Boolean).join(" · ");
            } else if (kind === "loads") {
              subtitle = [d.driver, d.vehicle_reg_nr].filter(Boolean).join(" · ");
            } else {
              subtitle = areaName.get(d.storage_area_id) ?? "";
            }
            return (
              <FieldListRow
                key={d.id}
                href={`/m/stock/${kind}/${d.reference}`}
                title={<RecordId className="text-[17px]">{docNumber(kind, d.reference)}</RecordId>}
                location={subtitle}
                time={when}
                chevron
              >
                {d.comment && <RowNote>{d.comment}</RowNote>}
              </FieldListRow>
            );
          })}
        </FieldList>
      )}
      {canDoc(roles, kind, "create") && <NewButton href={`/m/stock/${kind}/new`} />}
    </>
  );
}
