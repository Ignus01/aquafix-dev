import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/incidents/format";
import { INSPECTION_BACK_OFFICE, isInspectionAdmin } from "@/lib/inspections/permissions";
import { Gallery } from "../../incidents/photos";
import { PageHeader } from "../../page-header";
import { sectionHeadingClass } from "../../ui";
import { getAppTimeZone, getInspectionImageDownloadUrl } from "../../inspections/actions";
import { BackLink } from "../../inspections/back-link";
import { ReviewStatusChip } from "../../inspections/badges";
import { getReview } from "../actions";
import { ProcessForm } from "./process-form";

// One reading sent to admin: what was captured against the previous
// reading, its photos, and (for admins, while pending) Approve / Reject.
export default async function SentToAdminReviewPage(props: PageProps<"/admin/sent-to-admin/[reference]">) {
  const roles = await requireRole(INSPECTION_BACK_OFFICE);
  const { reference } = await props.params;
  const ref = Number(reference);
  if (!Number.isInteger(ref) || ref <= 0) notFound();

  const [review, timeZone] = await Promise.all([getReview(ref), getAppTimeZone()]);
  if (!review) notFound();

  const isAdmin = isInspectionAdmin(roles);
  const pending = review.status === "pending";

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader breadcrumb="Work / Sent to admin" title={`Reading ${review.reference}`} />
      <div className="flex flex-col gap-4 px-4 pb-10 md:px-8">
        <BackLink href={`/admin/sent-to-admin?tab=${pending ? "pending" : "all"}`} label="Sent to admin" />

        <section className="max-w-4xl rounded-card border border-border bg-card px-5 py-4">
          <div className="mb-3 flex items-center gap-3">
            <ReviewStatusChip status={review.status} />
            <span className="text-[13px] text-muted">
              Sent {formatDateTime(review.sent_at, timeZone)}
              {review.sent_by_name && ` by ${review.sent_by_name}`}
            </span>
          </div>
          <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            <Detail label="Asset">
              {review.asset_name ?? "—"} {review.asset_code && <span className="font-mono text-xs text-muted">{review.asset_code}</span>}
            </Detail>
            <Detail label="Asset type">{review.asset_type_name ?? "—"}</Detail>
            <Detail label="Location">{review.location_name ?? "—"}</Detail>
            <Detail label="Inspection">{review.inspection_name ?? "—"}</Detail>
            <Detail label="Inspection date">{formatDateTime(review.inspection_date, timeZone)}</Detail>
            <Detail label="Activity">
              <Link
                href={`/admin/inspections/activities/${review.activity_uid}`}
                className="font-mono text-[13px] text-primary hover:text-primary-hover"
              >
                {review.activity_uid}
              </Link>
            </Detail>
          </dl>
        </section>

        <section className="max-w-4xl rounded-card border border-border bg-card px-5 py-4">
          <h2 className={`${sectionHeadingClass} mb-3`}>Readings</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <Figure label="Previous reading" value={review.previous_value} />
            <Figure label="Reading sent" value={review.submitted_value} tone="danger" note={difference(review)} />
            <Figure
              label="Meter's cumulative value now"
              value={review.store_value}
              note="What the next reading is checked against."
            />
          </div>
          {review.current_value !== review.submitted_value && pending && (
            <p className="mt-3 text-[13px] text-muted">
              The reading on the inspection has since been changed to{" "}
              <span className="font-semibold text-ink tabular-nums">{review.current_value}</span>.
            </p>
          )}
        </section>

        {review.images.length > 0 && (
          <section className="max-w-4xl rounded-card border border-border bg-card px-5 py-4">
            <h2 className={`${sectionHeadingClass} mb-3`}>Photos</h2>
            <Gallery images={review.images} canDownload={isAdmin} getDownloadUrl={getInspectionImageDownloadUrl} />
          </section>
        )}

        {pending ? (
          isAdmin ? (
            <ProcessForm review={review} />
          ) : (
            <p className="max-w-4xl text-sm text-muted">Waiting for an admin to approve or reject this reading.</p>
          )
        ) : (
          <section className="max-w-4xl rounded-card border border-border bg-card px-5 py-4">
            <h2 className={`${sectionHeadingClass} mb-3`}>Outcome</h2>
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              <Detail label={review.status === "approved" ? "Approved" : "Rejected"}>
                {review.processed_at ? formatDateTime(review.processed_at, timeZone) : "—"}
                {review.processed_by_name && ` by ${review.processed_by_name}`}
              </Detail>
              {review.status === "approved" && (
                <Detail label="Approved reading">
                  <span className="font-semibold tabular-nums">{review.approved_value}</span>
                </Detail>
              )}
              <Detail label="Comment">
                <span className="whitespace-pre-line">{review.admin_comment || "—"}</span>
              </Detail>
            </dl>
          </section>
        )}
      </div>
    </div>
  );
}

function difference(r: { previous_value: number; submitted_value: number }) {
  const d = r.submitted_value - r.previous_value;
  return `${d < 0 ? "" : "+"}${Number(d.toPrecision(12))} on the previous reading`;
}

function Figure({
  label,
  value,
  note,
  tone,
}: {
  label: string;
  value: number | null;
  note?: string;
  tone?: "danger";
}) {
  return (
    <div className="rounded-control border border-border bg-subtle px-4 py-3">
      <div className="text-[12px] text-muted">{label}</div>
      <div className={`text-[22px] font-bold tabular-nums ${tone === "danger" ? "text-danger" : "text-ink"}`}>
        {value ?? "—"}
      </div>
      {note && <div className="text-[12px] text-muted">{note}</div>}
    </div>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-4">
      <dt className="w-28 shrink-0 text-[13px] text-muted">{label}</dt>
      <dd className="text-ink">{children}</dd>
    </div>
  );
}
