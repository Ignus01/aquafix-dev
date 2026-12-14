"use client";

import Link from "next/link";
import { formatDateTime } from "@/lib/incidents/format";
import { SYSTEM_OPTION } from "@/lib/grid/fields";
import { pendingReviewsGrid, reviewsGrid, type ReviewGridRow } from "@/lib/grid/specs/inspections";
import type { ChoiceOption, GridParams, GridResult } from "@/lib/grid/types";
import { changedColumns, Dash, type GridColumn } from "../grid/columns";
import { Grid } from "../grid/grid";
import type { RowMenuItem } from "../grid/row-menu";
import { ReviewStatusChip } from "../inspections/badges";

// Work → Sent to admin, one page at a time from
// inspection_cumulative_review_grid. Pending is the same grid with the
// waiting-only preset.

const reviewHref = (r: ReviewGridRow) => `/admin/sent-to-admin/${r.reference}`;
const activityHref = (uid: number) => `/admin/inspections/activities/${uid}`;

function reading(v: number | null) {
  return v === null ? <Dash /> : <span className="tabular-nums">{v}</span>;
}

export function ReviewsGrid({
  pending,
  result,
  params,
  lookups,
  userOptions,
  canProcess,
  timeZone,
}: {
  pending: boolean;
  result: GridResult<ReviewGridRow>;
  params: GridParams;
  lookups: Record<"location" | "type" | "inspection", ChoiceOption[]>;
  userOptions: ChoiceOption[];
  canProcess: boolean;
  timeZone: string;
}) {
  const columns: GridColumn<ReviewGridRow>[] = [
    { key: "uid", render: (r) => r.reference },
    { key: "status", render: (r) => <ReviewStatusChip status={r.status} /> },
    { key: "asset", render: (r) => r.asset_name ?? <Dash /> },
    { key: "type", render: (r) => r.asset_type_name ?? <Dash /> },
    { key: "location", render: (r) => r.location_name ?? <Dash /> },
    { key: "inspection", render: (r) => r.inspection_name ?? <Dash /> },
    { key: "previous", align: "right", render: (r) => reading(r.previous_value) },
    {
      key: "submitted",
      align: "right",
      render: (r) => <span className="font-semibold text-danger tabular-nums">{r.submitted_value}</span>,
    },
    { key: "approved", align: "right", render: (r) => reading(r.approved_value) },
    { key: "difference", align: "right", render: (r) => reading(r.difference) },
    {
      key: "activity",
      render: (r) => (
        <Link href={activityHref(r.activity_uid)} className="font-mono text-[13px] text-primary hover:text-primary-hover">
          {r.activity_uid}
        </Link>
      ),
    },
    { key: "date", render: (r) => <span className="tabular-nums">{formatDateTime(r.inspection_date, timeZone)}</span> },
    { key: "sent_by", render: (r) => r.sent_by_name ?? <Dash /> },
    {
      key: "processed",
      render: (r) =>
        r.processed_at ? <span className="tabular-nums">{formatDateTime(r.processed_at, timeZone)}</span> : <Dash />,
    },
    { key: "processed_by", render: (r) => r.processed_by_name ?? <Dash /> },
    {
      key: "comment",
      render: (r) =>
        r.admin_comment ? (
          <span className="line-clamp-1 max-w-[260px] text-muted" title={r.admin_comment}>
            {r.admin_comment}
          </span>
        ) : (
          <Dash />
        ),
    },
    { key: "images", align: "right", render: (r) => (r.image_count > 0 ? r.image_count : "0") },
    ...changedColumns<ReviewGridRow>(timeZone),
  ];

  const spec = pending ? pendingReviewsGrid : reviewsGrid;
  const keys = new Set(spec.fields.map((f) => f.key));

  function menu(r: ReviewGridRow): RowMenuItem[] {
    const open = canProcess && r.status === "pending";
    return [
      { label: open ? "Process" : "View", href: reviewHref(r) },
      { label: "View inspection", href: activityHref(r.activity_uid) },
      {
        label: "Copy link",
        onSelect: () => navigator.clipboard?.writeText(`${window.location.origin}${reviewHref(r)}`),
      },
    ];
  }

  return (
    <Grid
      mode="server"
      spec={spec}
      result={result}
      params={params}
      columns={columns.filter((c) => keys.has(c.key))}
      getKey={(r) => r.id}
      title={pending ? "Waiting for an admin" : "Sent to admin"}
      timeZone={timeZone}
      rowHref={reviewHref}
      rowLabel={(r) => `reading ${r.reference}`}
      rowMenu={menu}
      options={{
        ...lookups,
        sent_by: userOptions,
        processed_by: userOptions,
        changed_by: [...userOptions, SYSTEM_OPTION],
      }}
      emptyLabel={pending ? "Nothing is waiting for an admin." : "No readings have been sent to admin yet."}
    />
  );
}
