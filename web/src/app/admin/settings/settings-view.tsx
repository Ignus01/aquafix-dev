"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { formatDateTime } from "@/lib/incidents/format";
import type { ImageCursor, MigrationGroup, MigrationResult } from "@/lib/odata/migrate";
import type {
  BrevoKeyStatus,
  EmailLogRow,
  EmailLogStatus,
  KeyCheckResult,
  SettingsAuditRow,
  SettingsForm,
  SystemSettings,
} from "@/lib/settings/types";
import { Modal } from "../modal";
import {
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
  sectionHeadingClass,
  tableHeadCellClass,
} from "../ui";
import {
  removeApiKey,
  removeHydrusPassword,
  resendEmail,
  runDataMigration,
  saveSettings,
  sendTestEmail,
  setApiKey,
  setHydrusPassword,
  testConnection,
} from "./actions";

type Notice = { tone: "success" | "danger" | "muted"; text: string } | null;

const toneClass = {
  success: "border-success text-success",
  danger: "border-danger text-danger",
  muted: "border-border text-muted",
};

function NoticeLine({ notice }: { notice: Notice }) {
  if (!notice) return null;
  return <p className={`border-l-2 py-1 pl-3 text-[13px] ${toneClass[notice.tone]}`}>{notice.text}</p>;
}

function Pill({ tone, children }: { tone: "success" | "danger" | "warning" | "muted"; children: React.ReactNode }) {
  const styles = {
    success: "bg-success-bg text-success",
    danger: "bg-danger-bg text-danger",
    warning: "bg-warning-bg text-warning",
    muted: "bg-neutral-bg text-muted",
  }[tone];
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${styles}`}>
      {children}
    </span>
  );
}

const KEY_STATUS: Record<BrevoKeyStatus, { tone: "success" | "danger" | "warning" | "muted"; label: string }> = {
  valid: { tone: "success", label: "✔ Valid" },
  invalid: { tone: "danger", label: "Key invalid" },
  unknown: { tone: "warning", label: "Not checked" },
  not_configured: { tone: "muted", label: "Not configured" },
};

const LOG_STATUS: Record<EmailLogStatus, "success" | "danger" | "warning" | "muted"> = {
  sent: "success",
  failed: "danger",
  retrying: "warning",
  skipped: "muted",
};

function keyCheckNotice(check: KeyCheckResult): Notice {
  if (check.status === "valid") {
    return { tone: "success", text: `Key is valid${check.account ? ` — ${check.account}` : ""}.` };
  }
  if (check.status === "invalid") {
    return { tone: "danger", text: `Brevo rejected the key${check.message ? `: ${check.message}` : ""}.` };
  }
  return {
    tone: "muted",
    text: `Couldn't confirm the key with Brevo${check.message ? ` (${check.message})` : ""}. Try "Test connection" later.`,
  };
}

const AUDIT_LABELS: Record<string, string> = {
  brevo_api_key: "Brevo API key",
  email_enabled: "Notifications enabled",
  sender_name: "Sender name",
  sender_email: "Sender email",
  reply_to_email: "Reply-to email",
  app_url: "App URL",
  time_zone: "Time zone",
  vat_rate: "VAT rate",
  hydrus_password: "Hydrus password",
};

export function SettingsView({
  settings,
  emailLog,
  audit,
  odataConfigured,
  stockAlerts,
  mobileApp,
}: {
  settings: SystemSettings;
  emailLog: EmailLogRow[];
  audit: SettingsAuditRow[];
  odataConfigured: boolean;
  // The low-stock email list (its own section, below Stock).
  stockAlerts?: React.ReactNode;
  // Mobile app releases (its own section, after Hydrus).
  mobileApp?: React.ReactNode;
}) {
  const tz = settings.time_zone;
  const [form, setForm] = useState<SettingsForm>({
    email_enabled: settings.email_enabled,
    sender_name: settings.sender_name,
    sender_email: settings.sender_email ?? "",
    reply_to_email: settings.reply_to_email ?? "",
    app_url: settings.app_url ?? "",
    time_zone: settings.time_zone,
    // SET-R11: shown as a percentage, stored as a fraction.
    vat_percent: String(Math.round(settings.vat_rate * 10000) / 100),
  });
  const [saveNotice, setSaveNotice] = useState<Notice>(null);
  const [vatNotice, setVatNotice] = useState<Notice>(null);
  const [keyNotice, setKeyNotice] = useState<Notice>(null);
  const [testNotice, setTestNotice] = useState<Notice>(null);
  const [keyModal, setKeyModal] = useState(false);
  const [isPending, startTransition] = useTransition();

  const set = <K extends keyof SettingsForm>(key: K, value: SettingsForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  // SET-R08: the toggle only turns on when everything it needs is set.
  const missing = [
    !settings.has_key && "a Brevo API key",
    !form.sender_email.trim() && "a sender email",
    !form.app_url.trim() && "an App URL",
  ].filter(Boolean) as string[];
  const canEnable = missing.length === 0;

  const timeZones = useMemo(() => {
    const zones = Intl.supportedValuesOf("timeZone");
    return zones.includes(form.time_zone) ? zones : [form.time_zone, ...zones];
  }, [form.time_zone]);

  function save(target: "email" | "vat") {
    const setNotice = target === "email" ? setSaveNotice : setVatNotice;
    setNotice(null);
    startTransition(async () => {
      const res = await saveSettings({ ...form, email_enabled: form.email_enabled && canEnable });
      setNotice(res.error ? { tone: "danger", text: res.error } : { tone: "success", text: "Saved." });
    });
  }

  function runTestConnection() {
    setKeyNotice(null);
    startTransition(async () => {
      const res = await testConnection();
      setKeyNotice(res.error ? { tone: "danger", text: res.error } : res.check ? keyCheckNotice(res.check) : null);
    });
  }

  function runRemoveKey() {
    if (!confirm("Email notifications will stop until a new key is added.")) return;
    setKeyNotice(null);
    startTransition(async () => {
      const res = await removeApiKey();
      if (res.error) setKeyNotice({ tone: "danger", text: res.error });
      else {
        set("email_enabled", false);
        setKeyNotice({ tone: "muted", text: "Key removed. Notifications are off." });
      }
    });
  }

  function runSendTest() {
    setTestNotice(null);
    startTransition(async () => {
      const res = await sendTestEmail();
      setTestNotice(
        res.error
          ? { tone: "danger", text: res.error }
          : {
              tone: "success",
              text: `Sent to ${res.recipient}${res.messageId ? ` — Brevo message ID ${res.messageId}` : ""}.`,
            },
      );
    });
  }

  const keyStatus = KEY_STATUS[settings.brevo_key_status];

  return (
    <div className="flex flex-col gap-6 px-4 pb-10 md:px-8">
      {/* ------------------------------------------------------------------ */}
      <section className="rounded-card border border-border bg-card">
        <div className="border-b border-border px-5 py-4 md:px-6">
          <h2 className={sectionHeadingClass}>Email notifications (Brevo)</h2>
          <p className="mt-1 text-[13px] text-muted">
            When an incident is logged, everyone subscribed to its incident type is emailed.
          </p>
        </div>

        <div className="flex flex-col gap-6 px-5 py-5 md:px-6">
          <div className="grid gap-2 sm:grid-cols-[180px_1fr] sm:items-center">
            <span className={labelClass}>Notifications enabled</span>
            <div className="flex flex-col gap-1">
              <div
                className="flex gap-4"
                title={canEnable ? undefined : `Needs ${missing.join(", ")}.`}
              >
                {[
                  [true, "On"],
                  [false, "Off"],
                ].map(([value, label]) => (
                  <label
                    key={String(value)}
                    className={`flex items-center gap-2 text-sm ${
                      value && !canEnable ? "text-muted" : "text-ink"
                    }`}
                  >
                    <input
                      type="radio"
                      name="email_enabled"
                      checked={form.email_enabled === value && (!value || canEnable)}
                      disabled={Boolean(value) && !canEnable}
                      onChange={() => set("email_enabled", Boolean(value))}
                      className="accent-primary"
                    />
                    {label}
                  </label>
                ))}
              </div>
              {!canEnable && (
                <span className="text-xs text-muted">Needs {missing.join(", ")} before it can be turned on.</span>
              )}
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-[180px_1fr]">
            <span className={`${labelClass} sm:pt-1`}>Brevo API key</span>
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-3">
                {settings.has_key ? (
                  <span className="font-mono text-sm text-ink">
                    ●●●●●●●●●●●● …{settings.brevo_key_last4}
                  </span>
                ) : (
                  <span className="text-sm text-muted">No key configured</span>
                )}
                <Pill tone={keyStatus.tone}>
                  {keyStatus.label}
                  {settings.brevo_key_checked_at && settings.brevo_key_status !== "not_configured" && (
                    <span className="ml-1 font-normal">
                      · checked {formatDateTime(settings.brevo_key_checked_at, tz)}
                    </span>
                  )}
                </Pill>
                {settings.brevo_key_status === "valid" && settings.brevo_key_account && (
                  <span className="text-[13px] text-muted">{settings.brevo_key_account}</span>
                )}
              </div>
              {settings.brevo_key_status === "invalid" && (
                <p className="rounded-control bg-danger-bg px-3 py-2 text-[13px] text-danger">
                  Brevo rejects this key, so no emails can be sent. Replace it with a valid API v3 key.
                </p>
              )}
              {settings.brevo_key_changed_at && (
                <span className="text-xs text-muted">
                  Last changed {formatDateTime(settings.brevo_key_changed_at, tz)}
                  {settings.brevo_key_changed_by_name && ` by ${settings.brevo_key_changed_by_name}`}
                </span>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    setKeyNotice(null);
                    setKeyModal(true);
                  }}
                  className={secondaryButtonClass}
                >
                  {settings.has_key ? "Replace key" : "Add key"}
                </button>
                {settings.has_key && (
                  <>
                    <button type="button" disabled={isPending} onClick={runTestConnection} className={secondaryButtonClass}>
                      Test connection
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={runRemoveKey}
                      className="h-[40px] rounded-control border border-danger/30 bg-card px-4 text-sm font-medium text-danger transition-colors hover:bg-danger-bg disabled:opacity-60"
                    >
                      Remove key
                    </button>
                  </>
                )}
              </div>
              <NoticeLine notice={keyNotice} />
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-[180px_1fr] sm:items-center">
            <label htmlFor="sender_name" className={labelClass}>Sender name</label>
            <input
              id="sender_name"
              className={`${inputClass} max-w-md`}
              value={form.sender_name}
              onChange={(e) => set("sender_name", e.target.value)}
            />
          </div>

          <div className="grid gap-2 sm:grid-cols-[180px_1fr]">
            <label htmlFor="sender_email" className={`${labelClass} sm:pt-3`}>Sender email</label>
            <div className="flex flex-col gap-1">
              <input
                id="sender_email"
                type="email"
                className={`${inputClass} max-w-md`}
                value={form.sender_email}
                onChange={(e) => set("sender_email", e.target.value)}
                placeholder="notifications@example.com"
              />
              <span className="text-xs text-muted">Must be a sender or domain verified in your Brevo account.</span>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-[180px_1fr] sm:items-center">
            <label htmlFor="reply_to_email" className={labelClass}>Reply-to email</label>
            <input
              id="reply_to_email"
              type="email"
              className={`${inputClass} max-w-md`}
              value={form.reply_to_email}
              onChange={(e) => set("reply_to_email", e.target.value)}
              placeholder="Optional"
            />
          </div>

          <div className="grid gap-2 sm:grid-cols-[180px_1fr]">
            <label htmlFor="app_url" className={`${labelClass} sm:pt-3`}>App URL</label>
            <div className="flex flex-col gap-1">
              <input
                id="app_url"
                type="url"
                className={`${inputClass} max-w-md`}
                value={form.app_url}
                onChange={(e) => set("app_url", e.target.value)}
                placeholder="https://aquafix.example.com"
              />
              <span className="text-xs text-muted">
                Used for the &ldquo;View incident&rdquo; link: {(form.app_url.trim().replace(/\/+$/, "") || "https://…")}/incidents/1042
              </span>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-[180px_1fr] sm:items-center">
            <label htmlFor="time_zone" className={labelClass}>Time zone</label>
            <select
              id="time_zone"
              className={`${inputClass} max-w-md`}
              value={form.time_zone}
              onChange={(e) => set("time_zone", e.target.value)}
            >
              {timeZones.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
          </div>

          <NoticeLine notice={saveNotice} />
          <NoticeLine notice={testNotice} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-4 md:px-6">
          <button
            type="button"
            disabled={isPending || !settings.has_key}
            onClick={runSendTest}
            title={settings.has_key ? "Uses the saved settings" : "Add a Brevo API key first"}
            className={secondaryButtonClass}
          >
            Send test email to me
          </button>
          <button type="button" disabled={isPending} onClick={() => save("email")} className={primaryButtonClass}>
            {isPending ? "Saving…" : "Save changes"}
          </button>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      <section className="rounded-card border border-border bg-card">
        <div className="border-b border-border px-5 py-4 md:px-6">
          <h2 className={sectionHeadingClass}>Stock</h2>
        </div>
        <div className="flex flex-col gap-4 px-5 py-5 md:px-6">
          <div className="grid gap-2 sm:grid-cols-[180px_1fr]">
            <label htmlFor="vat_percent" className={`${labelClass} sm:pt-3`}>VAT percentage</label>
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <input
                  id="vat_percent"
                  type="number"
                  min={0}
                  max={100}
                  step={0.01}
                  className={`${inputClass} max-w-[120px]`}
                  value={form.vat_percent}
                  onChange={(e) => set("vat_percent", e.target.value)}
                />
                <span className="text-sm text-muted">%</span>
              </div>
              <span className="text-xs text-muted">Applies to prices calculated after the change.</span>
            </div>
          </div>
          <NoticeLine notice={vatNotice} />
        </div>
        <div className="flex justify-end border-t border-border px-5 py-4 md:px-6">
          <button type="button" disabled={isPending} onClick={() => save("vat")} className={primaryButtonClass}>
            {isPending ? "Saving…" : "Save changes"}
          </button>
        </div>
      </section>

      {stockAlerts}

      <HydrusPassword settings={settings} />

      {mobileApp}

      <DataMigration configured={odataConfigured} />

      <EmailLog rows={emailLog} timeZone={tz} />

      {audit.length > 0 && (
        <section className="rounded-card border border-border bg-card">
          <div className="border-b border-border px-5 py-4 md:px-6">
            <h2 className={sectionHeadingClass}>Recent changes</h2>
          </div>
          <ul className="flex flex-col divide-y divide-border">
            {audit.map((a) => (
              <li key={a.id} className="flex flex-wrap gap-x-3 gap-y-0.5 px-5 py-2.5 text-[13px] md:px-6">
                <span className="font-medium text-ink">
                  {AUDIT_LABELS[a.field] ?? a.field}
                  {a.field === "brevo_api_key" || a.field === "hydrus_password"
                    ? ` ${a.new_value?.replace(/^(key|password) /, "")}`
                    : `: ${a.old_value ?? "—"} → ${a.new_value ?? "—"}`}
                </span>
                <span className="text-muted">
                  {formatDateTime(a.changed_at, tz)}
                  {a.changed_by_name && ` by ${a.changed_by_name}`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {keyModal && <ReplaceKeyModal onClose={() => setKeyModal(false)} onSaved={setKeyNotice} />}
    </div>
  );
}

// The one password the Hydrus logger API is called with for every logger.
// Write-only: stored in Vault and never sent back to the browser.
function HydrusPassword({ settings }: { settings: SystemSettings }) {
  const [modal, setModal] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [isPending, startTransition] = useTransition();

  function remove() {
    if (!confirm("Remove the Hydrus password? Loggers will be pulled with an empty password.")) return;
    setNotice(null);
    startTransition(async () => {
      const res = await removeHydrusPassword();
      setNotice(res.error ? { tone: "danger", text: res.error } : { tone: "muted", text: "Password removed." });
    });
  }

  return (
    <section className="rounded-card border border-border bg-card">
      <div className="border-b border-border px-5 py-4 md:px-6">
        <h2 className={sectionHeadingClass}>Logger data (Hydrus)</h2>
        <p className="mt-1 text-[13px] text-muted">
          Readings are pulled daily at 06:00 for every active asset with a Hydrus logger code. See{" "}
          <Link href="/admin/logger-data" className="text-primary hover:text-primary-hover">
            Logger Data
          </Link>
          .
        </p>
      </div>
      <div className="flex flex-col gap-4 px-5 py-5 md:px-6">
        <div className="grid gap-2 sm:grid-cols-[180px_1fr]">
          <span className={`${labelClass} sm:pt-1`}>API password</span>
          <div className="flex flex-col gap-2">
            {settings.has_hydrus_password ? (
              <span className="font-mono text-sm text-ink">●●●●●●●●</span>
            ) : (
              <span className="text-sm text-muted">Not set: loggers are pulled with an empty password</span>
            )}
            {settings.hydrus_password_changed_at && (
              <span className="text-xs text-muted">
                Last changed {formatDateTime(settings.hydrus_password_changed_at, settings.time_zone)}
                {settings.hydrus_password_changed_by_name && ` by ${settings.hydrus_password_changed_by_name}`}
              </span>
            )}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  setNotice(null);
                  setModal(true);
                }}
                className={secondaryButtonClass}
              >
                {settings.has_hydrus_password ? "Replace password" : "Set password"}
              </button>
              {settings.has_hydrus_password && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={remove}
                  className="h-[40px] rounded-control border border-danger/30 bg-card px-4 text-sm font-medium text-danger transition-colors hover:bg-danger-bg disabled:opacity-60"
                >
                  Remove password
                </button>
              )}
            </div>
            <NoticeLine notice={notice} />
          </div>
        </div>
      </div>
      {modal && <HydrusPasswordModal onClose={() => setModal(false)} onSaved={setNotice} />}
    </section>
  );
}

function HydrusPasswordModal({ onClose, onSaved }: { onClose: () => void; onSaved: (n: Notice) => void }) {
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function submit() {
    setError(null);
    if (!password.trim()) {
      setError("Enter the password.");
      return;
    }
    startTransition(async () => {
      const res = await setHydrusPassword(password);
      setPassword("");
      if (res.error) {
        setError(res.error);
        return;
      }
      onSaved({ tone: "success", text: "Password saved." });
      onClose();
    });
  }

  return (
    <Modal
      open
      title="Hydrus API password"
      onClose={onClose}
      footer={
        <>
          <button type="button" disabled={isPending} onClick={onClose} className={secondaryButtonClass}>
            Cancel
          </button>
          <button type="button" disabled={isPending} onClick={submit} className={primaryButtonClass}>
            {isPending ? "Saving…" : "Save password"}
          </button>
        </>
      }
    >
      <form
        className="flex flex-col gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label htmlFor="hydrus_password" className={labelClass}>Password</label>
        <div className="flex gap-2">
          <input
            id="hydrus_password"
            autoFocus
            autoComplete="off"
            spellCheck={false}
            type={show ? "text" : "password"}
            className={`${inputClass} font-mono`}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button type="button" onClick={() => setShow((v) => !v)} className={`${secondaryButtonClass} shrink-0`}>
            {show ? "Hide" : "Show"}
          </button>
        </div>
        <span className="text-xs text-muted">
          Used for every Hydrus logger. Once saved, it can&apos;t be viewed again.
        </span>
        {error && <span className="text-xs text-danger">{error}</span>}
      </form>
    </Modal>
  );
}

const MIGRATION_LABEL: Record<MigrationGroup, string> = {
  reference: "Reference data",
  transactions: "Transactions",
  images: "Images",
};

const MIGRATION_CONFIRM: Record<MigrationGroup, string> = {
  reference: "Migrate reference data from the legacy system? Existing migrated records are updated to match the source.",
  transactions:
    "Migrate transactions and their photos from the legacy system? Existing migrated records are updated to match the source. Copying the photos can take hours, and this page has to stay open.",
  images:
    "Copy photos from the legacy system? Photos already copied are skipped. This can take hours, and this page has to stay open.",
};

const IMAGE_RUN_RETRIES = 3;

// Adds one image run to the running totals, entity by entity.
function addRun(sofar: MigrationResult | null, run: MigrationResult): MigrationResult {
  const entities = [...(sofar?.entities ?? [])];
  for (const e of run.entities) {
    const i = entities.findIndex((x) => x.label === e.label);
    if (i < 0) {
      entities.push(e);
      continue;
    }
    const prev = entities[i];
    entities[i] = {
      ...e,
      fetched: prev.fetched + e.fetched,
      created: prev.created + e.created,
      updated: prev.updated + e.updated,
      skipped: prev.skipped + e.skipped,
      failed: prev.failed + e.failed,
      errors: [...prev.errors, ...e.errors].slice(0, 10),
    };
  }
  return { ...run, entities, notes: [...new Set([...(sofar?.notes ?? []), ...run.notes])] };
}

// Pulls data from the legacy system's OData services. Create-or-update, so it
// can be run repeatedly; nothing is ever deleted. Reference data first, since
// transactions point at it, and images last, since they point at transactions.
function DataMigration({ configured }: { configured: boolean }) {
  const [result, setResult] = useState<MigrationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [group, setGroup] = useState<MigrationGroup | null>(null);
  const [copyingImages, setCopyingImages] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Images take many server calls, each picking up where the last stopped. A
  // lost call (timeout, network blip) is retried from the same position.
  async function copyImages(sofar: MigrationResult | null) {
    setCopyingImages(true);
    let totals = sofar;
    let cursor: ImageCursor | null = { source: 0, skip: 0 };
    let misses = 0;
    while (cursor) {
      let res: Awaited<ReturnType<typeof runDataMigration>>;
      try {
        res = await runDataMigration("images", cursor);
        misses = 0;
      } catch (e) {
        if (++misses > IMAGE_RUN_RETRIES) throw e;
        await new Promise((resolve) => setTimeout(resolve, 5_000));
        continue;
      }
      if (res.result) {
        totals = addRun(totals, res.result);
        setResult(totals);
      }
      setError(res.error);
      if (res.error) return;
      cursor = res.result?.next ?? null;
    }
  }

  function run(target: MigrationGroup) {
    if (!confirm(MIGRATION_CONFIRM[target])) return;
    setError(null);
    setResult(null);
    setGroup(target);
    // Set out here: a state update at the start of the transition only shows
    // once the whole transition ends, which for images is hours away.
    setCopyingImages(target === "images");
    startTransition(async () => {
      try {
        if (target === "images") {
          await copyImages(null);
          return;
        }
        const res = await runDataMigration(target);
        setResult(res.result ?? null);
        setError(res.error);
        if (target === "transactions" && !res.error) await copyImages(res.result ?? null);
      } catch {
        setError("The migration did not finish (the request may have timed out). Run it again — it picks up where it left off.");
      }
    });
  }

  const totals = result?.entities.reduce(
    (t, e) => ({
      created: t.created + e.created,
      updated: t.updated + e.updated,
      skipped: t.skipped + e.skipped,
      failed: t.failed + e.failed,
    }),
    { created: 0, updated: 0, skipped: 0, failed: 0 },
  );
  const images = result?.entities.filter((e) => e.total !== undefined) ?? [];
  const imagesChecked = images.reduce((n, e) => n + e.fetched, 0);
  const imagesCopied = images.reduce((n, e) => n + e.created, 0);

  return (
    <section className="rounded-card border border-border bg-card">
      <div className="border-b border-border px-5 py-4 md:px-6">
        <h2 className={sectionHeadingClass}>Data migration</h2>
        <p className="mt-1 text-[13px] text-muted">
          Copies data from the legacy system. Records are matched on their legacy ID (or name / code for records
          created here), so you can run it as often as you like: existing records are updated, new ones are created,
          nothing is deleted. Changes made here to migrated fields are overwritten by the legacy values. Photos are the exception: once copied they are left alone.
        </p>
        <ul className="mt-2 list-disc pl-5 text-[13px] text-muted">
          <li>
            <span className="font-medium text-ink">Reference data</span> — regions, organisations, asset types,
            locations, gradings, assets, incident types and inspection setup. Run this first.
          </li>
          <li>
            <span className="font-medium text-ink">Transactions</span> — instructions, inspection activities and values,
            cumulative values, incidents and notes, services, then the photos on incidents, notes and inspection
            values. Run this after reference data.
          </li>
          <li>
            <span className="font-medium text-ink">Photos only</span> — continues copying photos without migrating
            the transactions again. Use it if the page was closed part-way, or to retry photos that failed.
          </li>
        </ul>
      </div>

      <div className="flex flex-col gap-4 px-5 py-5 md:px-6">
        {!configured && (
          <p className="border-l-2 border-border py-1 pl-3 text-[13px] text-muted">
            The OData connection isn&apos;t configured. Set ODATA_BASE_URL, ODATA_USERNAME and ODATA_PASSWORD on the server.
          </p>
        )}
        {isPending && group && !copyingImages && (
          <NoticeLine notice={{ tone: "muted", text: `Migrating ${MIGRATION_LABEL[group].toLowerCase()}… this can take a few minutes.` }} />
        )}
        {isPending && copyingImages && (
          <NoticeLine
            notice={{
              tone: "muted",
              text: `Copying photos… ${imagesChecked} of ${images.reduce((n, e) => n + (e.total ?? 0), 0) || "?"} checked, ${imagesCopied} copied so far. Keep this page open.`,
            }}
          />
        )}
        {error && <NoticeLine notice={{ tone: "danger", text: error }} />}
        {totals && group && !isPending && (
          <NoticeLine
            notice={{
              tone: totals.failed ? "danger" : "success",
              text: `${MIGRATION_LABEL[group]}: ${totals.created} created, ${totals.updated} updated${totals.skipped ? `, ${totals.skipped} skipped` : ""}${totals.failed ? `, ${totals.failed} failed` : ""}.`,
            }}
          />
        )}
        {result?.notes.map((n, i) => <NoticeLine key={i} notice={{ tone: "muted", text: n }} />)}
        {result && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-subtle">
                  <th className={`${tableHeadCellClass} !px-3`}>Data</th>
                  <th className={tableHeadCellClass}>Found</th>
                  <th className={tableHeadCellClass}>Created</th>
                  <th className={tableHeadCellClass}>Updated</th>
                  <th className={tableHeadCellClass}>Skipped</th>
                  <th className={tableHeadCellClass}>Failed</th>
                </tr>
              </thead>
              <tbody>
                {result.entities.map((e) => (
                  <tr key={e.label} className="border-t border-border align-top">
                    <td className="px-3 py-2 text-ink">
                      {e.label}
                      {e.errors.length > 0 && (
                        <ul className="mt-1 list-disc pl-5 text-xs text-danger">
                          {e.errors.map((m, i) => (
                            <li key={i}>{m}</li>
                          ))}
                          {e.failed > e.errors.length && <li>…and {e.failed - e.errors.length} more</li>}
                        </ul>
                      )}
                    </td>
                    <td className="px-3 py-2 font-mono text-[13px] text-muted">{e.fetched}</td>
                    <td className="px-3 py-2 font-mono text-[13px] text-muted">{e.created}</td>
                    <td className="px-3 py-2 font-mono text-[13px] text-muted">{e.updated}</td>
                    <td className="px-3 py-2 font-mono text-[13px] text-muted">{e.skipped}</td>
                    <td className={`px-3 py-2 font-mono text-[13px] ${e.failed ? "text-danger" : "text-muted"}`}>{e.failed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex flex-wrap justify-end gap-2 border-t border-border px-5 py-4 md:px-6">
        <button
          type="button"
          disabled={isPending || !configured}
          onClick={() => run("reference")}
          className={secondaryButtonClass}
        >
          {isPending && group === "reference" ? "Migrating…" : "Migrate reference data"}
        </button>
        <button
          type="button"
          disabled={isPending || !configured}
          onClick={() => run("images")}
          className={secondaryButtonClass}
        >
          {isPending && group === "images" ? "Copying…" : "Photos only"}
        </button>
        <button
          type="button"
          disabled={isPending || !configured}
          onClick={() => run("transactions")}
          className={primaryButtonClass}
        >
          {isPending && group === "transactions" ? "Migrating…" : "Migrate transactions"}
        </button>
      </div>
    </section>
  );
}

// SET-R02/R03: a password-type input, sent once to the server and cleared.
function ReplaceKeyModal({ onClose, onSaved }: { onClose: () => void; onSaved: (n: Notice) => void }) {
  const [key, setKey] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function submit() {
    setError(null);
    const value = key.trim();
    if (!value) {
      setError("Enter the API key.");
      return;
    }
    startTransition(async () => {
      const res = await setApiKey(value);
      setKey("");
      if (res.error) {
        setError(res.error);
        return;
      }
      onSaved(res.check ? keyCheckNotice(res.check) : { tone: "muted", text: "Key saved." });
      onClose();
    });
  }

  return (
    <Modal
      open
      title="Brevo API key"
      onClose={onClose}
      footer={
        <>
          <button type="button" disabled={isPending} onClick={onClose} className={secondaryButtonClass}>
            Cancel
          </button>
          <button type="button" disabled={isPending} onClick={submit} className={primaryButtonClass}>
            {isPending ? "Saving…" : "Save key"}
          </button>
        </>
      }
    >
      <form
        className="flex flex-col gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label htmlFor="brevo_key" className={labelClass}>API v3 key</label>
        <div className="flex gap-2">
          <input
            id="brevo_key"
            autoFocus
            autoComplete="off"
            spellCheck={false}
            type={show ? "text" : "password"}
            className={`${inputClass} font-mono`}
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="xkeysib-…"
          />
          <button type="button" onClick={() => setShow((v) => !v)} className={`${secondaryButtonClass} shrink-0`}>
            {show ? "Hide" : "Show"}
          </button>
        </div>
        <span className="text-xs text-muted">
          Once saved, the key can&apos;t be viewed again. It is checked with Brevo straight away.
        </span>
        {error && <span className="text-xs text-danger">{error}</span>}
      </form>
    </Modal>
  );
}

// Email log grid (EML-R11, R12). Failed notifications can be resent.
function EmailLog({ rows, timeZone }: { rows: EmailLogRow[]; timeZone: string }) {
  const [status, setStatus] = useState<EmailLogStatus | "">("");
  const [recipient, setRecipient] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = recipient.trim().toLowerCase();
    return rows.filter((r) => {
      if (status && r.status !== status) return false;
      if (q && !(r.recipient_email ?? "").includes(q)) return false;
      const day = r.created_at.slice(0, 10);
      if (from && day < from) return false;
      if (to && day > to) return false;
      return true;
    });
  }, [rows, status, recipient, from, to]);

  function resend(row: EmailLogRow) {
    setError(null);
    startTransition(async () => {
      const res = await resendEmail(row.id);
      if (res.error) setError(res.error);
    });
  }

  return (
    <section className="rounded-card border border-border bg-card">
      <div className="flex flex-wrap items-center gap-2.5 border-b border-border px-5 py-4 md:px-6">
        <h2 className={`${sectionHeadingClass} mr-auto`}>Email log</h2>
        <select
          aria-label="Status"
          value={status}
          onChange={(e) => setStatus(e.target.value as EmailLogStatus | "")}
          className={`${inputClass} !h-[36px] !w-auto`}
        >
          <option value="">Any status</option>
          <option value="sent">Sent</option>
          <option value="failed">Failed</option>
          <option value="retrying">Retrying</option>
          <option value="skipped">Skipped</option>
        </select>
        <input
          aria-label="Recipient"
          value={recipient}
          onChange={(e) => setRecipient(e.target.value)}
          placeholder="Recipient"
          className={`${inputClass} !h-[36px] !w-44`}
        />
        <input
          aria-label="From date"
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className={`${inputClass} !h-[36px] !w-auto`}
        />
        <input
          aria-label="To date"
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className={`${inputClass} !h-[36px] !w-auto`}
        />
      </div>

      {error && <p className="mx-5 mt-3 border-l-2 border-danger py-1 pl-3 text-[13px] text-danger">{error}</p>}

      {filtered.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-muted">
          {rows.length === 0 ? "No emails have been sent yet." : "No log entries match these filters."}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-subtle">
                <th className={`${tableHeadCellClass} !px-5`}>Date</th>
                <th className={tableHeadCellClass}>Recipient</th>
                <th className={tableHeadCellClass}>Subject</th>
                <th className={tableHeadCellClass}>Status</th>
                <th className={tableHeadCellClass}>HTTP</th>
                <th className={tableHeadCellClass}>Message ID</th>
                <th className={tableHeadCellClass}>Error</th>
                <th className={tableHeadCellClass} />
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-t border-border align-top">
                  <td className="px-5 py-2.5 whitespace-nowrap text-muted">{formatDateTime(r.created_at, timeZone)}</td>
                  <td className="px-3 py-2.5 text-ink">{r.recipient_email ?? "—"}</td>
                  <td className="px-3 py-2.5 text-ink">
                    {r.incident_reference ? (
                      <Link href={`/admin/incidents/${r.incident_reference}`} className="hover:text-primary">
                        {r.subject ?? "—"}
                      </Link>
                    ) : (
                      (r.subject ?? "—")
                    )}
                    {r.tag === "test" && <span className="ml-2"><Pill tone="muted">test</Pill></span>}
                  </td>
                  <td className="px-3 py-2.5">
                    <Pill tone={LOG_STATUS[r.status]}>
                      {r.status}
                      {r.attempt && r.attempt > 1 ? ` · try ${r.attempt}` : ""}
                    </Pill>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[13px] text-muted">{r.http_status ?? "—"}</td>
                  <td className="px-3 py-2.5">
                    <span className="block max-w-[180px] truncate font-mono text-[12px] text-muted" title={r.brevo_message_id ?? undefined}>
                      {r.brevo_message_id ?? "—"}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-[13px] text-muted">
                    <span title={r.response_body ?? undefined}>
                      {r.error_reason ?? "—"}
                      {r.status === "skipped" && r.response_body ? ` — ${r.response_body}` : ""}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {r.can_resend && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => resend(r)}
                        className="text-xs font-semibold text-primary hover:text-primary-hover disabled:opacity-60"
                      >
                        Resend
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
