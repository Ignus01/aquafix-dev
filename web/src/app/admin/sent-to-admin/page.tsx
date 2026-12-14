import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { parseGridParams } from "@/lib/grid/params";
import { pendingReviewsGrid, reviewsGrid } from "@/lib/grid/specs/inspections";
import { INSPECTION_BACK_OFFICE, isInspectionAdmin } from "@/lib/inspections/permissions";
import { PageHeader } from "../page-header";
import { getAppTimeZone, listInspectionLookups, listUserOptions } from "../inspections/actions";
import { countPendingReviews, listReviewGrid } from "./actions";
import { ReviewsGrid } from "./reviews-grid";

const TABS = [
  { key: "pending", label: "Pending" },
  { key: "all", label: "All" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

// Work → Sent to admin: cumulative readings lower than the meter's previous
// reading that an inspector sent to admin after the save failed. Admins
// approve (optionally correcting the reading) or reject them; viewers see
// them read-only.
export default async function SentToAdminPage(props: PageProps<"/admin/sent-to-admin">) {
  const roles = await requireRole(INSPECTION_BACK_OFFICE);
  const searchParams = await props.searchParams;
  const tab: TabKey = TABS.find((t) => t.key === searchParams.tab)?.key ?? "pending";
  const pending = tab === "pending";

  const timeZone = await getAppTimeZone();
  const params = parseGridParams(searchParams, pending ? pendingReviewsGrid : reviewsGrid);
  const [result, lookups, userOptions, pendingCount] = await Promise.all([
    listReviewGrid(pending, params, timeZone),
    listInspectionLookups(),
    listUserOptions(),
    countPendingReviews(),
  ]);

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader breadcrumb="Work / Sent to admin" title="Sent to admin" />

      <div className="px-4 pb-10 md:px-8">
        <p className="mb-4 max-w-[720px] text-sm text-muted">
          Cumulative readings lower than the previous reading. The inspection was saved; the reading waits here and
          doesn&apos;t move the meter&apos;s cumulative value until an admin approves it.
        </p>

        <nav className="mb-6 flex gap-1 overflow-x-auto border-b border-border [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {TABS.map((t) => (
            <Link
              key={t.key}
              href={`/admin/sent-to-admin?tab=${t.key}`}
              className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors ${
                tab === t.key ? "border-primary text-primary" : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {t.label}
              {t.key === "pending" && pendingCount > 0 && (
                <span className="rounded-full bg-warning-bg px-2 py-0.5 text-[11px] font-semibold text-warning tabular-nums">
                  {pendingCount}
                </span>
              )}
            </Link>
          ))}
        </nav>

        <ReviewsGrid
          pending={pending}
          result={result}
          params={params}
          lookups={{ location: lookups.location, type: lookups.type, inspection: lookups.inspection }}
          userOptions={userOptions}
          canProcess={isInspectionAdmin(roles)}
          timeZone={timeZone}
        />
      </div>
    </div>
  );
}
