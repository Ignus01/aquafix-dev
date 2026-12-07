import { notFound } from "next/navigation";
import { SERVICE_TYPE_LABELS } from "@/lib/services/types";
import { getAppTimeZone, getServiceDetail } from "../../../admin/services/actions";
import { shortDate } from "../../format";
import { Chip, DetailList, Header, Overline, RecordId } from "../../ui";

export const metadata = { title: "Service · AquaFix" };

const money = (n: number) => `R ${n.toLocaleString("en-ZA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Read-only service card for the field. Completing a service (costs, invoice,
// files) is done in the back office.
export default async function ServicePage(props: PageProps<"/m/services/[reference]">) {
  const { reference } = await props.params;
  const ref = Number(reference);
  if (!Number.isInteger(ref)) notFound();
  const [service, timeZone] = await Promise.all([getServiceDetail(ref), getAppTimeZone()]);
  if (!service) notFound();

  const rows: [string, React.ReactNode][] = [
    ["Asset", service.asset.name],
    ["Code", <RecordId key="code">{service.asset.code}</RecordId>],
    ["Type", SERVICE_TYPE_LABELS[service.service_type]],
    ["Due", shortDate(service.due_date, timeZone)],
    [
      "Status",
      service.is_completed ? (
        <Chip key="s" tone="success">
          Completed {shortDate(service.completed_date, timeZone)}
        </Chip>
      ) : (
        <Chip key="s" tone="neutral">
          Open
        </Chip>
      ),
    ],
    ["Supplier", service.supplier?.name ?? "—"],
    ["Invoice", service.invoice_nr ?? "—"],
    ["Parts", money(service.total_part_cost)],
    ["Labour", money(service.total_labour_cost)],
    ["Total", <b key="t">{money(service.total_cost)}</b>],
  ];

  return (
    <>
      <Header title={`Service ${service.reference}`} backHref="/m/services" />
      <Overline>Service</Overline>
      <DetailList rows={rows} />
      {service.comment && (
        <>
          <Overline>Comment</Overline>
          <p className="border-y border-border bg-card px-4 py-3 text-field whitespace-pre-line">{service.comment}</p>
        </>
      )}
      {service.files.length > 0 && (
        <p className="px-4 py-3 text-[15px] text-muted">{service.files.length} file(s) attached (view in the back office).</p>
      )}
    </>
  );
}
