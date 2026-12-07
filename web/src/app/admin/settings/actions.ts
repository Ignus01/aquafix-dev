"use server";

import { revalidatePath } from "next/cache";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { friendlyError } from "@/lib/db-errors";
import { odataConfigured } from "@/lib/odata/client";
import {
  runODataImageMigration,
  runODataMigration,
  type ImageCursor,
  type MigrationGroup,
  type MigrationResult,
} from "@/lib/odata/migrate";
import type {
  EmailLogRow,
  KeyCheckResult,
  MobileAppRelease,
  MobileAppStatus,
  PublishReleaseInput,
  SettingsAuditRow,
  SettingsForm,
  SystemSettings,
} from "@/lib/settings/types";

// Admin → System Settings. Every action is system_admin-only here, and again
// in the database (RLS + the RPCs' require_system_admin()) and in the Edge
// Functions — hiding the menu item isn't the gate (spec "Navigation").

type ActionResult = { error: string | null };

async function requireSystemAdmin() {
  await requireRole(["system_admin"]);
}

function revalidate() {
  revalidatePath("/admin/settings");
}

async function names(ids: (string | null)[]) {
  const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  const map = new Map<string, string>();
  if (unique.length === 0) return map;
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_user_names", { p_ids: unique });
  for (const row of (data ?? []) as { id: string; name: string }[]) map.set(row.id, row.name);
  return map;
}

export async function getSettings(): Promise<SystemSettings> {
  await requireSystemAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("system_settings")
    .select(
      "email_enabled, brevo_secret_id, brevo_key_last4, brevo_key_status, brevo_key_checked_at, " +
        "brevo_key_account, brevo_key_changed_at, brevo_key_changed_by, sender_name, sender_email, " +
        "reply_to_email, app_url, time_zone, vat_rate, " +
        "hydrus_secret_id, hydrus_password_changed_at, hydrus_password_changed_by",
    )
    .eq("id", 1)
    .single();
  if (error) throw error;
  const row = data as unknown as Omit<
    SystemSettings,
    "has_key" | "brevo_key_changed_by_name" | "has_hydrus_password" | "hydrus_password_changed_by_name"
  > & {
    brevo_secret_id: string | null;
    brevo_key_changed_by: string | null;
    hydrus_secret_id: string | null;
    hydrus_password_changed_by: string | null;
  };
  const nameMap = await names([row.brevo_key_changed_by, row.hydrus_password_changed_by]);
  const { brevo_secret_id, brevo_key_changed_by, hydrus_secret_id, hydrus_password_changed_by, ...rest } = row;
  return {
    ...rest,
    vat_rate: Number(row.vat_rate),
    has_key: brevo_secret_id !== null,
    brevo_key_changed_by_name: brevo_key_changed_by ? (nameMap.get(brevo_key_changed_by) ?? null) : null,
    has_hydrus_password: hydrus_secret_id !== null,
    hydrus_password_changed_by_name: hydrus_password_changed_by
      ? (nameMap.get(hydrus_password_changed_by) ?? null)
      : null,
  };
}

export async function listEmailLog(): Promise<EmailLogRow[]> {
  await requireSystemAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("email_log")
    .select(
      "id, created_at, tag, outbox_id, recipient_email, subject, status, attempt, http_status, " +
        "brevo_message_id, error_reason, response_body, incident:incident_id(reference)",
    )
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(500);
  if (error) throw error;

  const rows = data as unknown as (Omit<EmailLogRow, "incident_reference" | "can_resend"> & {
    outbox_id: number | null;
    incident: { reference: number } | null;
  })[];
  // Rows are newest first, so the first row seen per outbox is its latest.
  const latestPerOutbox = new Map<number, number>();
  for (const r of rows) {
    if (r.outbox_id !== null && !latestPerOutbox.has(r.outbox_id)) latestPerOutbox.set(r.outbox_id, r.id);
  }
  return rows.map(({ outbox_id, incident, ...r }) => ({
    ...r,
    incident_reference: incident?.reference ?? null,
    can_resend:
      r.status === "failed" && outbox_id !== null && latestPerOutbox.get(outbox_id) === r.id,
  }));
}

export async function listSettingsAudit(): Promise<SettingsAuditRow[]> {
  await requireSystemAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("settings_audit")
    .select("id, changed_at, changed_by, field, old_value, new_value")
    .order("changed_at", { ascending: false })
    .limit(20);
  if (error) throw error;
  const nameMap = await names(data.map((r) => r.changed_by));
  return data.map(({ changed_by, ...r }) => ({
    ...r,
    changed_by_name: changed_by ? (nameMap.get(changed_by) ?? null) : null,
  }));
}

function isProduction() {
  return process.env.VERCEL_ENV
    ? process.env.VERCEL_ENV === "production"
    : process.env.NODE_ENV === "production";
}

// update_system_settings (SET-R06..R08, R11). The database validates
// everything; localhost is only refused here because only the app knows
// which environment it runs in (SET-R07).
export async function saveSettings(form: SettingsForm): Promise<ActionResult> {
  await requireSystemAdmin();
  const appUrl = form.app_url.trim();
  if (isProduction() && /^http:\/\//i.test(appUrl)) {
    return { error: "App URL must be an absolute https:// URL." };
  }
  const vat = Number(form.vat_percent);
  if (form.vat_percent.trim() === "" || Number.isNaN(vat)) {
    return { error: "VAT must be a percentage between 0 and 100, with up to 2 decimals." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_system_settings", {
    p_email_enabled: form.email_enabled,
    p_sender_name: form.sender_name,
    p_sender_email: form.sender_email,
    p_reply_to_email: form.reply_to_email,
    p_app_url: appUrl,
    p_time_zone: form.time_zone,
    p_vat_percent: vat,
  });
  if (error) return { error: friendlyError(error) };
  revalidate();
  return { error: null };
}

async function invokeFunction<T>(name: string): Promise<{ data: T | null; error: string | null }> {
  const supabase = await createClient();
  const { data, error } = await supabase.functions.invoke(name, { method: "POST", body: {} });
  if (!error) return { data: data as T, error: null };
  if (error instanceof FunctionsHttpError) {
    const body = await (error.context as Response).json().catch(() => null);
    return { data: null, error: body?.error ?? "The request failed." };
  }
  return { data: null, error: "Could not reach the email service. Try again." };
}

async function validateKey(): Promise<{ error: string | null; check?: KeyCheckResult }> {
  const { data, error } = await invokeFunction<KeyCheckResult>("brevo-validate-key");
  if (error || !data) return { error: error ?? "Could not check the key." };
  return { error: null, check: data };
}

// SET-R02..R04: store the key (write-only), then check it against Brevo.
export async function setApiKey(
  key: string,
): Promise<{ error: string | null; check?: KeyCheckResult }> {
  await requireSystemAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_brevo_api_key", { p_key: key });
  if (error) return { error: friendlyError(error) };
  const result = await validateKey();
  revalidate();
  // The key is saved even if the check couldn't run; its status stays "unknown".
  return result.error ? { error: null } : result;
}

// "Test connection" (SET-R04 on demand).
export async function testConnection(): Promise<{ error: string | null; check?: KeyCheckResult }> {
  await requireSystemAdmin();
  const result = await validateKey();
  revalidate();
  return result;
}

// SET-R05.
export async function removeApiKey(): Promise<ActionResult> {
  await requireSystemAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_brevo_api_key");
  if (error) return { error: friendlyError(error) };
  revalidate();
  return { error: null };
}

// SET-R09.
export async function sendTestEmail(): Promise<{ error: string | null; messageId?: string; recipient?: string }> {
  await requireSystemAdmin();
  const { data, error } = await invokeFunction<{ messageId: string | null; recipient: string }>(
    "brevo-send-test",
  );
  revalidate();
  if (error || !data) return { error: error ?? "Brevo rejected the email." };
  return { error: null, messageId: data.messageId ?? undefined, recipient: data.recipient };
}

// Legacy-system migration (Settings → Data migration). Create-or-update, so it
// can be run as often as needed. Uses the service role: the legacy rows are
// written on behalf of the system, not the signed-in user.
//
// Images take many calls: pass the `next` cursor of each result back in until
// it is null. Only the first call for a group needs no cursor.
export async function runDataMigration(
  group: MigrationGroup,
  cursor?: ImageCursor,
): Promise<{ error: string | null; result?: MigrationResult }> {
  await requireSystemAdmin();
  if (!odataConfigured()) {
    return { error: "The OData connection isn't configured (ODATA_BASE_URL, ODATA_USERNAME, ODATA_PASSWORD)." };
  }
  if (group === "images") {
    const source = Number(cursor?.source ?? 0);
    const skip = Number(cursor?.skip ?? 0);
    if (!Number.isInteger(source) || source < 0 || !Number.isInteger(skip) || skip < 0) {
      return { error: "Invalid migration position." };
    }
    const result = await runODataImageMigration({ source, skip });
    if (!result.next) revalidatePath("/admin", "layout");
    return { error: result.fatal, result };
  }
  const result = await runODataMigration(group === "transactions" ? "transactions" : "reference");
  revalidatePath("/admin", "layout");
  return { error: result.fatal, result };
}

// Hydrus logger API password: stored in Vault (write-only).
export async function setHydrusPassword(password: string): Promise<ActionResult> {
  await requireSystemAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_hydrus_password", { p_password: password });
  if (error) return { error: friendlyError(error) };
  revalidate();
  return { error: null };
}

export async function removeHydrusPassword(): Promise<ActionResult> {
  await requireSystemAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_hydrus_password");
  if (error) return { error: friendlyError(error) };
  revalidate();
  return { error: null };
}

// EML-R12.
export async function resendEmail(logId: number): Promise<ActionResult> {
  await requireSystemAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("resend_email", { p_log_id: logId });
  if (error) return { error: friendlyError(error) };
  revalidate();
  return { error: null };
}

// --- Stock alert list (MWTS R6) --------------------------------------------
// Who gets the daily low-stock email.

export type StockAlertPeople = {
  recipients: { id: string; name: string }[];
  candidates: { id: string; name: string }[];
};

export async function listStockAlertPeople(): Promise<StockAlertPeople> {
  await requireSystemAdmin();
  const supabase = await createClient();
  const [{ data: rows, error }, { data: people, error: peopleError }] = await Promise.all([
    supabase.from("stock_alert_recipient").select("user_id").order("created_at"),
    supabase.rpc("list_stock_collectors"),
  ]);
  if (error) throw error;
  if (peopleError) throw peopleError;
  const all = (people ?? []) as { id: string; name: string }[];
  const ids = ((rows ?? []) as { user_id: string }[]).map((r) => r.user_id);
  const names = new Map(all.map((p) => [p.id, p.name]));
  const missing = ids.filter((id) => !names.has(id));
  if (missing.length > 0) {
    const { data } = await supabase.rpc("get_user_names", { p_ids: missing });
    for (const n of (data ?? []) as { id: string; name: string }[]) names.set(n.id, n.name);
  }
  return {
    recipients: ids.map((id) => ({ id, name: names.get(id) ?? "—" })),
    candidates: all.filter((p) => !ids.includes(p.id)),
  };
}

export async function addStockAlertRecipient(userId: string): Promise<ActionResult> {
  await requireSystemAdmin();
  if (!userId) return { error: "Choose a person." };
  const supabase = await createClient();
  const { error } = await supabase.from("stock_alert_recipient").insert({ user_id: userId });
  if (error) return { error: error.code === "23505" ? "That person is already on the list." : friendlyError(error) };
  revalidatePath("/admin/settings");
  return { error: null };
}

export async function removeStockAlertRecipient(userId: string): Promise<ActionResult> {
  await requireSystemAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("stock_alert_recipient").delete().eq("user_id", userId);
  if (error) return { error: friendlyError(error) };
  revalidatePath("/admin/settings");
  return { error: null };
}

// ---------------------------------------------------------------------------
// Mobile app releases (20261207140000_mobile_app_releases). The APK is read,
// hashed and uploaded in the browser (lib/settings/app-release-upload.ts):
// a server action can't take a 100 MB body.
// ---------------------------------------------------------------------------

export async function getMobileAppStatus(): Promise<MobileAppStatus> {
  await requireSystemAdmin();
  const supabase = await createClient();
  const [cfg, rel] = await Promise.all([
    supabase.rpc("get_mobile_app_config"),
    supabase
      .from("mobile_app_release")
      .select("id, version, version_code, size_bytes, release_notes, required, published_at, published_by")
      .order("version_code", { ascending: false })
      .limit(20),
  ]);
  if (cfg.error) throw cfg.error;
  if (rel.error) throw rel.error;
  const c = ((cfg.data ?? []) as {
    min_app_version: string;
    latest_version: string | null;
    latest_version_code: number | null;
  }[])[0];
  const rows = (rel.data ?? []) as (Omit<MobileAppRelease, "published_by_name"> & { published_by: string | null })[];
  const nameMap = await names(rows.map((r) => r.published_by));
  return {
    min_app_version: c?.min_app_version ?? "0.0.0",
    latest_version: c?.latest_version ?? null,
    latest_version_code: c?.latest_version_code ?? null,
    releases: rows.map(({ published_by, ...r }) => ({
      ...r,
      size_bytes: Number(r.size_bytes),
      published_by_name: published_by ? (nameMap.get(published_by) ?? null) : null,
    })),
  };
}

export async function publishMobileRelease(input: PublishReleaseInput): Promise<ActionResult> {
  await requireSystemAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("publish_mobile_app_release", {
    p_version: input.version,
    p_version_code: input.version_code,
    p_storage_path: input.storage_path,
    p_sha256: input.sha256,
    p_size_bytes: input.size_bytes,
    p_release_notes: input.release_notes,
    p_required: input.required,
  });
  if (error) return { error: friendlyError(error) };
  revalidate();
  return { error: null };
}

export async function setMinAppVersion(version: string): Promise<ActionResult> {
  await requireSystemAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_mobile_min_app_version", { p_version: version.trim() });
  if (error) return { error: friendlyError(error) };
  revalidate();
  return { error: null };
}
