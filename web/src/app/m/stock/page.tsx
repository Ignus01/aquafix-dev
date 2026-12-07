import { getCurrentUserRoles } from "@/lib/auth";
import { canDoc } from "@/lib/stock-manager/permissions";
import type { DocKind } from "@/lib/stock-manager/docs";
import { BoxIcon, CalculatorIcon, ClipboardCheckIcon, ClipboardListIcon, FilePlusIcon, TruckIcon } from "../icons";
import { Empty, FieldList, FieldListRow, Header, Overline, RowLine, SmallDisc } from "../ui";

export const metadata = { title: "Stock · AquaFix" };

const ITEMS: { kind: DocKind; label: string; hint: string; icon: React.ReactNode; href?: string }[] = [
  // MWTS spec R3: purchase orders to collect (assigned to me, or to nobody).
  { kind: "intakes", label: "Collect", hint: "Purchase orders to collect", icon: <BoxIcon />, href: "/m/stock/collect" },
  // What is in my kit (and any other kit or store).
  { kind: "work-orders", label: "On hand", hint: "What is in a kit or store", icon: <ClipboardCheckIcon />, href: "/m/stock/on-hand" },
  { kind: "loads", label: "Intakes", hint: "Receive a delivery", icon: <FilePlusIcon /> },
  { kind: "transfers", label: "Transfers", hint: "Between kits and stores", icon: <TruckIcon /> },
  { kind: "work-orders", label: "Stock usage", hint: "Stock used on a site", icon: <ClipboardListIcon /> },
  { kind: "stock-takes", label: "Stock take", hint: "Count a kit or store", icon: <CalculatorIcon /> },
];

export default async function StockHome() {
  const roles = await getCurrentUserRoles();
  const items = ITEMS.filter((t) => canDoc(roles, t.kind, t.href === "/m/stock/collect" ? "create" : "read"));
  return (
    <>
      <Header title="Stock" />
      {items.length === 0 ? (
        <Empty icon={<BoxIcon />}>No stock functions available for your role.</Empty>
      ) : (
        <>
          <Overline>Do</Overline>
          <FieldList>
            {items.map((t) => (
              <FieldListRow
                key={t.href ?? t.label}
                href={t.href ?? `/m/stock/${t.kind}`}
                leading={<SmallDisc>{t.icon}</SmallDisc>}
                title={t.label}
                chevron
              >
                <RowLine muted>
                  <span className="text-[15px]">{t.hint}</span>
                </RowLine>
              </FieldListRow>
            ))}
          </FieldList>
        </>
      )}
    </>
  );
}
