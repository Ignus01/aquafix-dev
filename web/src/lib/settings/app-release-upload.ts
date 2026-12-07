"use client";

import { createClient } from "@/lib/supabase/client";
import { readApkManifest, type ApkManifest } from "./apk-manifest";

export const APP_RELEASE_BUCKET = "app-releases";
// The production AquaFix Capture app id (mobile/app.config.ts). Staging and
// development builds install as separate apps, so they're refused here.
export const CAPTURE_PACKAGE = "co.aquafix.capture";
const APK_TYPE = "application/vnd.android.package-archive";
export const MAX_APK_BYTES = 300 * 1024 * 1024;

export type CheckedApk = ApkManifest & { sha256: string; size: number };

// Reads the version from the APK's manifest and hashes it, before upload.
export async function checkApk(file: File): Promise<CheckedApk> {
  if (!file.name.toLowerCase().endsWith(".apk")) throw new Error("Choose an .apk file.");
  if (file.size === 0) throw new Error("That file is empty.");
  if (file.size > MAX_APK_BYTES) throw new Error("APKs can be at most 300 MB.");
  const manifest = await readApkManifest(file);
  if (manifest.packageName !== CAPTURE_PACKAGE) {
    throw new Error(
      `This APK is ${manifest.packageName}, not the production app (${CAPTURE_PACKAGE}). Build it with APP_ENV=production.`,
    );
  }
  if (!/^\d+\.\d+\.\d+$/.test(manifest.versionName)) {
    throw new Error(`The APK's version "${manifest.versionName}" must look like 1.2.0.`);
  }
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  const sha256 = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return { ...manifest, sha256, size: file.size };
}

export async function uploadApk(file: File, versionCode: number): Promise<string> {
  const path = `${versionCode}/${crypto.randomUUID()}.apk`;
  const { error } = await createClient()
    .storage.from(APP_RELEASE_BUCKET)
    .upload(path, file, { contentType: APK_TYPE, upsert: false });
  if (error) {
    const tooBig = /maximum allowed size|too large|413/i.test(error.message);
    throw new Error(
      tooBig
        ? "Storage refused the file as too large. Raise the upload size limit in Supabase (Storage → Settings)."
        : "Upload failed. Check your connection and try again.",
    );
  }
  return path;
}

// Best-effort clean-up when publishing fails after the upload.
export async function discardApk(path: string): Promise<void> {
  try {
    await createClient().storage.from(APP_RELEASE_BUCKET).remove([path]);
  } catch {
    // Nothing links to it; harmless.
  }
}
