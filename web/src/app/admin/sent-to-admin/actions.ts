"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { friendlyError } from "@/lib/db-errors";
import { gridQuery } from "@/lib/grid/query";
import { pendingReviewsGrid, reviewsGrid, type ReviewGridRow } from "@/lib/grid/specs/inspections";
import type { GridParams, GridResult } from "@/lib/grid/types";
import type { IncidentImage } from "@/lib/incidents/types";
import { INSPECTION_ADMINS, INSPECTION_BACK_OFFICE } from "@/lib/inspections/permissions";
import type { ReviewDetail } from "@/lib/inspections/types";
import { createClient } from "@/lib/supabase/server";

// Work → Sent to admin: cumulative readings lower than the previous one that
// an inspector sent to admin from capture (inspection_cumulative_review,
// 20261214120000_cumulative_send_to_admin.sql). Admins approve or reject
// them; viewers see them read-only. Every call runs with the caller's own
// session: RLS and process_cumulative_review's role check are the real gate.

const BUCKET = "inspection-images";
const SIGNED_URL_TTL = 60 * 60;

export async function listReviewGrid(
  pending: boolean,
  params: GridParams,
  timeZone: string,
): Promise<GridResult<ReviewGridRow>> {
  await requireRole(INSPECTION_BACK_OFFICE);
  const supabase = await createClient();
  return gridQuery<ReviewGridRow>(supabase, pending ? pendingReviewsGrid : reviewsGrid, params, { timeZone });
}

// The sidebar's and the Pending tab's count. 0 for anyone RLS hides them from.
export async function countPendingReviews(): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("inspection_cumulative_review")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending");
  if (error) return 0;
  return count ?? 0;
}

// One reading sent to admin, with the reading on the inspection now, the
// meter's current store value and the reading's photos.
export async function getReview(reference: number): Promise<ReviewDetail | null> {
  await requireRole(INSPECTION_BACK_OFFICE);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("inspection_cumulative_review_grid")
    .select(
      "id, reference, status, inspection_value_id, asset_id, inspection_id, activity_uid, inspection_date, " +
        "asset_name, asset_code, asset_type_name, location_name, inspection_name, previous_value, submitted_value, " +
        "approved_value, admin_comment, sent_at, sent_by_name, processed_at, processed_by_name",
    )
    .eq("reference", reference)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const row = data as unknown as Omit<ReviewDetail, "current_value" | "store_value" | "images"> & {
    inspection_value_id: string;
    asset_id: string;
    inspection_id: string;
  };

  const [value, store, images] = await Promise.all([
    supabase.from("inspection_value").select("decimal_value").eq("id", row.inspection_value_id).single(),
    supabase
      .from("inspection_cumulative_value")
      .select("latest_value")
      .eq("inspection_id", row.inspection_id)
      .eq("asset_id", row.asset_id)
      .maybeSingle(),
    supabase
      .from("inspection_image")
      .select("id, storage_path, thumbnail_path, mime_type, created_by, created_at")
      .eq("inspection_value_id", row.inspection_value_id)
      .order("created_at"),
  ]);
  if (value.error) throw value.error;
  if (store.error) throw store.error;
  if (images.error) throw images.error;

  return {
    id: row.id,
    reference: row.reference,
    status: row.status,
    activity_uid: row.activity_uid,
    inspection_date: row.inspection_date,
    asset_name: row.asset_name,
    asset_code: row.asset_code,
    asset_type_name: row.asset_type_name,
    location_name: row.location_name,
    inspection_name: row.inspection_name,
    previous_value: Number(row.previous_value),
    submitted_value: Number(row.submitted_value),
    approved_value: row.approved_value === null ? null : Number(row.approved_value),
    admin_comment: row.admin_comment,
    sent_at: row.sent_at,
    sent_by_name: row.sent_by_name,
    processed_at: row.processed_at,
    processed_by_name: row.processed_by_name,
    current_value: Number(value.data.decimal_value),
    store_value: store.data ? Number(store.data.latest_value) : null,
    images: await signImages(supabase, images.data),
  };
}

async function signImages(
  supabase: Awaited<ReturnType<typeof createClient>>,
  images: { id: string; storage_path: string; thumbnail_path: string | null; mime_type: string; created_by: string | null; created_at: string }[],
): Promise<IncidentImage[]> {
  const paths = [...new Set(images.flatMap((i) => [i.storage_path, i.thumbnail_path ?? i.storage_path]))];
  const urls = new Map<string, string>();
  if (paths.length > 0) {
    const { data } = await supabase.storage.from(BUCKET).createSignedUrls(paths, SIGNED_URL_TTL);
    for (const entry of data ?? []) {
      if (entry.path && entry.signedUrl) urls.set(entry.path, entry.signedUrl);
    }
  }
  return images.map((i) => ({
    id: i.id,
    mime_type: i.mime_type,
    created_by: i.created_by,
    created_at: i.created_at,
    url: urls.get(i.storage_path) ?? null,
    thumb_url: urls.get(i.thumbnail_path ?? i.storage_path) ?? urls.get(i.storage_path) ?? null,
  }));
}

// Approve (optionally correcting the reading) or reject. On approval the
// meter's cumulative value takes the reading unless a later reading has
// already been accepted.
export async function processReview(
  id: string,
  approve: boolean,
  value: number | null,
  comment: string,
): Promise<{ error: string | null; storeUpdated?: boolean }> {
  await requireRole(INSPECTION_ADMINS);
  if (approve && value !== null && !Number.isFinite(value)) return { error: "Enter a number." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("process_cumulative_review", {
    p_review_id: id,
    p_approve: approve,
    p_value: approve ? value : null,
    p_comment: comment,
  });
  if (error) return { error: friendlyError(error) };
  // The queue, its count in the sidebar, and the inspection grids.
  revalidatePath("/admin", "layout");
  return { error: null, storeUpdated: (data as { store_updated: boolean }).store_updated };
}
