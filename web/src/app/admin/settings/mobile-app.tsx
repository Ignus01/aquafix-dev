"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { formatDateTime } from "@/lib/incidents/format";
import { checkApk, discardApk, uploadApk, type CheckedApk } from "@/lib/settings/app-release-upload";
import type { MobileAppStatus } from "@/lib/settings/types";
import { inputClass, labelClass, primaryButtonClass, secondaryButtonClass, sectionHeadingClass } from "../ui";
import { publishMobileRelease, setMinAppVersion } from "./actions";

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

function megabytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Admin → System Settings → Mobile app. Publishing an APK makes every phone
// running an older build offer the update (mobile/src/update/).
export function MobileApp({ status, timeZone }: { status: MobileAppStatus; timeZone: string }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [apk, setApk] = useState<CheckedApk | null>(null);
  const [checking, setChecking] = useState(false);
  const [notes, setNotes] = useState("");
  const [required, setRequired] = useState(false);
  const [step, setStep] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [minVersion, setMinVersion] = useState(status.min_app_version);
  const [minNotice, setMinNotice] = useState<Notice>(null);
  const [isPending, startTransition] = useTransition();

  const tooOld = apk && status.latest_version_code !== null && apk.versionCode <= status.latest_version_code;
  const busy = checking || step !== null || isPending;

  async function choose(f: File | null) {
    setFile(f);
    setApk(null);
    setNotice(null);
    if (!f) return;
    setChecking(true);
    try {
      setApk(await checkApk(f));
    } catch (e) {
      setNotice({ tone: "danger", text: e instanceof Error ? e.message : "That APK can't be read." });
    } finally {
      setChecking(false);
    }
  }

  async function publish() {
    if (!file || !apk || tooOld) return;
    setNotice(null);
    let path: string | null = null;
    try {
      setStep(`Uploading ${megabytes(apk.size)}…`);
      path = await uploadApk(file, apk.versionCode);
      setStep("Publishing…");
      const res = await publishMobileRelease({
        version: apk.versionName,
        version_code: apk.versionCode,
        storage_path: path,
        sha256: apk.sha256,
        size_bytes: apk.size,
        release_notes: notes,
        required,
      });
      if (res.error) {
        await discardApk(path);
        setNotice({ tone: "danger", text: res.error });
        return;
      }
      setNotice({
        tone: "success",
        text: `Version ${apk.versionName} published. Phones offer it on their next sync.`,
      });
      setFile(null);
      setApk(null);
      setNotes("");
      setRequired(false);
      if (fileRef.current) fileRef.current.value = "";
      router.refresh();
    } catch (e) {
      if (path) await discardApk(path);
      setNotice({ tone: "danger", text: e instanceof Error ? e.message : "Publishing failed." });
    } finally {
      setStep(null);
    }
  }

  function saveMin() {
    setMinNotice(null);
    startTransition(async () => {
      const res = await setMinAppVersion(minVersion);
      setMinNotice(res.error ? { tone: "danger", text: res.error } : { tone: "success", text: "Saved." });
      if (!res.error) router.refresh();
    });
  }

  return (
    <section className="rounded-card border border-border bg-card">
      <div className="border-b border-border px-5 py-4 md:px-6">
        <h2 className={sectionHeadingClass}>Mobile app (AquaFix Capture)</h2>
        <p className="mt-1 text-[13px] text-muted">
          Upload a new Android APK here. Phones running an older version show an update prompt; the user taps Install
          in Android&apos;s own dialog.
        </p>
      </div>

      <div className="flex flex-col gap-5 px-5 py-5 md:px-6">
        <div className="grid gap-2 sm:grid-cols-[180px_1fr]">
          <span className={`${labelClass} sm:pt-1`}>Current release</span>
          <span className="text-sm text-ink">
            {status.latest_version ? (
              <>
                {status.latest_version}{" "}
                <span className="text-muted">(version code {status.latest_version_code})</span>
              </>
            ) : (
              <span className="text-muted">None published yet</span>
            )}
          </span>
        </div>

        <div className="grid gap-2 sm:grid-cols-[180px_1fr]">
          <label htmlFor="min_app_version" className={`${labelClass} sm:pt-3`}>Minimum version</label>
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="min_app_version"
                className={`${inputClass} max-w-[140px] font-mono`}
                value={minVersion}
                onChange={(e) => setMinVersion(e.target.value)}
                placeholder="1.2.0"
              />
              <button
                type="button"
                disabled={busy || minVersion.trim() === status.min_app_version}
                onClick={saveMin}
                className={secondaryButtonClass}
              >
                Save
              </button>
            </div>
            <span className="text-xs text-muted">
              Older apps keep uploading saved work but can&apos;t capture until they update. 0.0.0 allows every version.
            </span>
            <NoticeLine notice={minNotice} />
          </div>
        </div>

        <div className="grid gap-2 border-t border-border pt-5 sm:grid-cols-[180px_1fr]">
          <label htmlFor="apk_file" className={`${labelClass} sm:pt-1`}>Publish a new version</label>
          <div className="flex flex-col gap-3">
            <input
              ref={fileRef}
              id="apk_file"
              type="file"
              accept=".apk,application/vnd.android.package-archive"
              disabled={busy}
              onChange={(e) => void choose(e.target.files?.[0] ?? null)}
              className="text-sm text-ink file:mr-3 file:h-[36px] file:rounded-control file:border file:border-border file:bg-card file:px-3 file:text-sm file:font-medium file:text-ink hover:file:bg-hover"
            />
            {checking && <span className="text-sm text-muted">Reading the APK…</span>}
            {apk && (
              <div className="text-sm text-ink">
                Version <span className="font-semibold">{apk.versionName}</span>{" "}
                <span className="text-muted">
                  (version code {apk.versionCode}) · {megabytes(apk.size)}
                </span>
                {tooOld && (
                  <p className="mt-1 text-[13px] text-danger">
                    The current release already has version code {status.latest_version_code}. Raise versionCode in
                    mobile/app.config.ts and build again: Android won&apos;t install an APK with a lower or equal code.
                  </p>
                )}
              </div>
            )}
            {apk && !tooOld && (
              <>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="release_notes" className={labelClass}>What&apos;s new (shown on the phone)</label>
                  <textarea
                    id="release_notes"
                    rows={3}
                    maxLength={1000}
                    className={`${inputClass} h-auto py-2`}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    disabled={busy}
                  />
                </div>
                <label className="flex items-start gap-2 text-sm text-ink">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={required}
                    disabled={busy}
                    onChange={(e) => setRequired(e.target.checked)}
                  />
                  <span>
                    Require this version
                    <span className="block text-xs text-muted">
                      Sets the minimum version to {apk.versionName}: older apps stop capturing until they update.
                    </span>
                  </span>
                </label>
                <div>
                  <button type="button" disabled={busy} onClick={() => void publish()} className={primaryButtonClass}>
                    {step ?? `Publish ${apk.versionName}`}
                  </button>
                </div>
              </>
            )}
            <NoticeLine notice={notice} />
          </div>
        </div>
      </div>

      {status.releases.length > 0 && (
        <div className="border-t border-border">
          <h3 className="px-5 pt-4 text-xs font-semibold tracking-wide text-muted uppercase md:px-6">Releases</h3>
          <ul className="flex flex-col divide-y divide-border">
            {status.releases.map((r) => (
              <li key={r.id} className="flex flex-col gap-0.5 px-5 py-2.5 text-[13px] md:px-6">
                <span className="flex flex-wrap gap-x-3">
                  <span className="font-medium text-ink">
                    {r.version} <span className="font-normal text-muted">(code {r.version_code})</span>
                    {r.required && <span className="ml-2 text-warning">Required</span>}
                  </span>
                  <span className="text-muted">
                    {formatDateTime(r.published_at, timeZone)}
                    {r.published_by_name && ` by ${r.published_by_name}`} · {megabytes(r.size_bytes)}
                  </span>
                </span>
                {r.release_notes && <span className="whitespace-pre-line text-muted">{r.release_notes}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
