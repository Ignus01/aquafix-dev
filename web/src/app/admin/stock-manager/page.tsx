import Link from "next/link";
import { BACK_OFFICE_ROLES, requireRole } from "@/lib/auth";
import { withChanged } from "@/lib/grid/changed";
import { DOC_CONFIG, type DocKind } from "@/lib/stock-manager/docs";
import { STOCK_READERS, canDoc } from "@/lib/stock-manager/permissions";
import { PageHeader } from "../page-header";
import { PlusIcon } from "../icons";
import { inputClass, secondaryButtonClass } from "../ui";
import { getAppTimeZone } from "../services/actions";
import { todayInZone } from "@/lib/inspections/dates";
import {
  getOptions,
  getStockPeriod,
  listCostPerSite,
  listDocuments,
  listMissingStock,
  listStock,
  listTransactions,
} from "./actions";
import { DocList, StockSummary, Transactions } from "./lists";
import { MonthEnd } from "./month-end";
import { CostPerSite, MissingStock } from "./reports";

const TABS: { key: string; label: string; kind?: DocKind }[] = [
  { key: "summary", label: "Stock summary" },
  { key: "purchase-orders", label: "Purchase orders", kind: "purchase-orders" },
  { key: "loads", label: "Loads", kind: "loads" },
  { key: "intakes", label: "Intakes", kind: "intakes" },
  { key: "transfers", label: "Transfers", kind: "transfers" },
  { key: "work-orders", label: "Stock usage", kind: "work-orders" },
  { key: "stock-takes", label: "Stock takes", kind: "stock-takes" },
  { key: "transactions", label: "Transactions" },
  { key: "cost-per-site", label: "Cost per site" },
  { key: "missing", label: "Missing stock" },
  { key: "month-end", label: "Month end" },
];

// "2026-11" → first and last day of that month.
const firstDay = (month: string) => `${month}-01`;
function lastDay(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}
function previousMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

// Stock manager: stock on hand (the sum of the ledger) and the documents that
// move it. Tabs a role can't read are left out.
export default async function StockManagerPage(props: PageProps<"/admin/stock-manager">) {
  // The actions stay open to `user` for the phone stock screens; the back-office
  // pages are not (Work section only).
  await requireRole(BACK_OFFICE_ROLES);
  const roles = await requireRole(STOCK_READERS);
  const params = await props.searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

  const tabs = TABS.filter((t) => !t.kind || canDoc(roles, t.kind, "read"));
  const tab = tabs.find((t) => t.key === one(params.tab)) ?? tabs[0];

  const [options, timeZone] = await Promise.all([getOptions(), getAppTimeZone()]);
  const kind = tab.kind;
  // Intakes are created from a load, so only the others get a New button.
  const canCreate = kind && kind !== "intakes" && canDoc(roles, kind, "create");

  const today = todayInZone(timeZone);
  const isMonth = (v: string | undefined) => !!v && /^\d{4}-\d{2}$/.test(v);
  const toMonth = isMonth(one(params.to)) ? (one(params.to) as string) : today.slice(0, 7);
  const fromMonth = isMonth(one(params.from)) ? (one(params.from) as string) : previousMonth(toMonth);
  const isReport = tab.key === "cost-per-site" || tab.key === "missing";

  const itemFilter = one(params.item) ?? "";
  const areaFilter = one(params.area) ?? "";

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        breadcrumb="Stock / Stock Manager"
        title="Stock Manager"
        actions={
          canCreate && (
            <Link
              href={`/admin/stock-manager/${kind}/new`}
              className="flex h-[38px] items-center gap-2 rounded-control bg-primary px-4 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
            >
              <PlusIcon className="h-4 w-4" />
              New {DOC_CONFIG[kind].label.toLowerCase()}
            </Link>
          )
        }
      />

      <div className="px-4 pb-10 md:px-8">
        <nav className="mb-6 flex gap-1 overflow-x-auto border-b border-border [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tabs.map((t) => (
            <Link
              key={t.key}
              href={`/admin/stock-manager?tab=${t.key}`}
              className={`border-b-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors ${
                tab.key === t.key ? "border-primary text-primary" : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {t.label}
            </Link>
          ))}
        </nav>

        {tab.key === "summary" && <StockSummary rows={await listStock()} options={options} timeZone={timeZone} />}

        {tab.key === "transactions" && (
          <>
            <form method="get" className="mb-4 flex flex-wrap items-end gap-3">
              <input type="hidden" name="tab" value="transactions" />
              <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                Item
                <select name="item" defaultValue={itemFilter} className={`${inputClass} min-w-56`}>
                  <option value="">All items</option>
                  {options.items.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                Storage area
                <select name="area" defaultValue={areaFilter} className={`${inputClass} min-w-56`}>
                  <option value="">All storage areas</option>
                  {options.storageAreas.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit" className={secondaryButtonClass}>
                Filter
              </button>
            </form>
            <Transactions
              rows={await listTransactions({ item: itemFilter, area: areaFilter })}
              options={options}
              timeZone={timeZone}
            />
            <p className="mt-2 text-xs text-muted">Showing the latest 300 movements.</p>
          </>
        )}

        {isReport && (
          <form method="get" className="mb-4 flex flex-wrap items-end gap-3">
            <input type="hidden" name="tab" value={tab.key} />
            <label className="flex flex-col gap-1 text-xs font-medium text-muted">
              From month
              <input type="month" name="from" defaultValue={fromMonth} className={inputClass} />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted">
              To month
              <input type="month" name="to" defaultValue={toMonth} className={inputClass} />
            </label>
            <button type="submit" className={secondaryButtonClass}>
              Show
            </button>
            <p className="pb-2 text-xs text-muted">Valued at the price paid for the batches the stock came from. Export opens in Excel.</p>
          </form>
        )}
        {tab.key === "cost-per-site" && (
          <CostPerSite rows={await listCostPerSite(firstDay(fromMonth), lastDay(toMonth))} timeZone={timeZone} />
        )}
        {tab.key === "missing" && (
          <>
            <MissingStock rows={await listMissingStock(firstDay(fromMonth), lastDay(toMonth))} timeZone={timeZone} />
            <p className="mt-1 text-xs text-muted">Shortfalls found by stock takes of storage areas linked to a technician.</p>
          </>
        )}
        {tab.key === "month-end" && (
          <MonthEnd
            period={await getStockPeriod()}
            canManage={roles.includes("system_admin") || roles.includes("admin")}
            today={today}
            timeZone={timeZone}
          />
        )}

        {kind && (
          <DocList kind={kind} rows={(await withChanged(await listDocuments(kind)))[0]} options={options} timeZone={timeZone} />
        )}
      </div>
    </div>
  );
}
