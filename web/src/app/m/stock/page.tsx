import { getCurrentUserRoles } from "@/lib/auth";
import { canDoc } from "@/lib/stock-manager/permissions";
import type { DocKind } from "@/lib/stock-manager/docs";
import { BoxIcon, CalculatorIcon, ClipboardCheckIcon, ClipboardListIcon, FilePlusIcon, TruckIcon } from "../icons";
import { Header, Tile } from "../ui";

export const metadata = { title: "Stock · AquaFix" };

const TILES: { kind: DocKind; label: string; meta: string; icon: React.ReactNode; href?: string }[] = [
  // MWTS spec R3: purchase orders to collect (assigned to me, or to nobody).
  { kind: "intakes", label: "Collect", meta: "Orders to pick up", icon: <BoxIcon className="h-6 w-6" />, href: "/m/stock/collect" },
  // What is in my kit (and any other kit or store).
  { kind: "work-orders", label: "On hand", meta: "What is in a kit or store", icon: <ClipboardCheckIcon className="h-6 w-6" />, href: "/m/stock/on-hand" },
  { kind: "loads", label: "Intakes", meta: "Receive a delivery", icon: <FilePlusIcon className="h-6 w-6" /> },
  { kind: "transfers", label: "Transfers", meta: "Move between stores", icon: <TruckIcon className="h-6 w-6" /> },
  { kind: "work-orders", label: "Stock Usage", meta: "Record what was used", icon: <ClipboardListIcon className="h-6 w-6" /> },
  { kind: "stock-takes", label: "Stock Take", meta: "Count a store", icon: <CalculatorIcon className="h-6 w-6" /> },
];

export default async function StockHome() {
  const roles = await getCurrentUserRoles();
  const tiles = TILES.filter((t) => canDoc(roles, t.kind, t.href === "/m/stock/collect" ? "create" : "read"));
  return (
    <>
      <Header title="Stock" />
      <main className="grid grid-cols-2 gap-3 px-4 pt-3 pb-6">
        {tiles.map((t) => (
          <Tile key={t.href ?? t.label} href={t.href ?? `/m/stock/${t.kind}`} label={t.label} meta={t.meta}>
            {t.icon}
          </Tile>
        ))}
        {tiles.length === 0 && <p className="col-span-2 py-8 text-center text-[18px] text-muted">No stock functions available for your role.</p>}
      </main>
    </>
  );
}
