import { notFound } from "next/navigation";
import { DOC_CONFIG, docNumber, isDocKind, type Field } from "@/lib/stock-manager/docs";
import { getAppTimeZone } from "../../../../admin/inspections/actions";
import { getDocument, getOptions } from "../../../../admin/stock-manager/actions";
import { shortDate, shortDateTime } from "../../../format";
import { DetailList, Header, Overline } from "../../../ui";

export const metadata = { title: "Stock · AquaFix" };

// Read-only view of a captured document and its lines.
export default async function StockDocPage(props: PageProps<"/m/stock/[kind]/[reference]">) {
  const { kind, reference } = await props.params;
  const ref = Number(reference);
  if (!isDocKind(kind) || !Number.isInteger(ref)) notFound();
  const cfg = DOC_CONFIG[kind];

  const [doc, options, timeZone] = await Promise.all([getDocument(kind, ref), getOptions(), getAppTimeZone()]);
  if (!doc) notFound();

  function show(f: Field, raw: unknown): string {
    if (raw === null || raw === undefined || raw === "") return "—";
    if (f.type === "select") return options[f.options!].find((o) => o.value === raw)?.label ?? String(raw);
    if (f.type === "date") return shortDate(String(raw), timeZone);
    if (f.type === "datetime") return shortDateTime(String(raw), timeZone);
    if (f.type === "bool") return raw ? "Yes" : "No";
    return String(raw);
  }
  const typeLabel = (f: Field, v: unknown) =>
    f.key === "transfer_type" ? (options.transferTypes.find((o) => o.value === v)?.label ?? String(v)) : show(f, v);

  return (
    <>
      <Header title={docNumber(kind, doc.header.reference)} backHref={`/m/stock/${kind}`} />
      <Overline>Details</Overline>
      <DetailList
        rows={cfg.header
          .filter((f) => !f.showWhen || f.showWhen(Object.fromEntries(Object.entries(doc.header).map(([k, v]) => [k, String(v ?? "")]))))
          .map((f) => [f.label, typeLabel(f, doc.header[f.key])])}
      />
      {cfg.line && (
        <>
          <Overline>
            {cfg.line.plural} ({doc.lines.length})
          </Overline>
          <ul className="divide-y divide-divider border-y border-border bg-card">
            {doc.lines.length === 0 && <li className="px-4 py-4 text-field text-muted">No lines.</li>}
            {doc.lines.map((l) => (
              <li key={l.id} className="px-4 py-3">
                {cfg.line!.fields.map((f) => (
                  <div key={f.key} className="flex justify-between gap-3 text-field">
                    <span className="text-[15px] leading-6 text-muted">{f.label}</span>
                    <span className="text-right">{show(f, l[f.key])}</span>
                  </div>
                ))}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
