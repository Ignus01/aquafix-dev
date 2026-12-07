// Downloads the published APK and hands it to Android's installer. A
// sideloaded app can't update itself silently: Android shows its own Install
// dialog, and the first time asks the user to allow installs from AquaFix
// Capture (REQUEST_INSTALL_PACKAGES in app.config.ts). The update keeps the
// app's data, including work still waiting to upload, because it has the same
// app id and signing key.
import { Directory, File, Paths } from "expo-file-system";
import { startActivityAsync } from "expo-intent-launcher";
import { APP_RELEASE_BUCKET, APP_VERSION_CODE } from "../config";
import type { LatestRelease } from "../domain/update";
import { supabase } from "./supabase";

const APK_TYPE = "application/vnd.android.package-archive";
// Intent.FLAG_GRANT_READ_URI_PERMISSION: lets the installer read our content:// URI.
const FLAG_GRANT_READ_URI_PERMISSION = 0x00000001;

function updatesDir(): Directory {
  return new Directory(Paths.cache, "updates");
}

function apkFile(release: LatestRelease): File {
  return new File(updatesDir(), `aquafix-capture-${release.versionCode}.apk`);
}

// A download that is already on the phone and matches the published hash.
async function verified(file: File, sha256: string): Promise<boolean> {
  if (!file.exists) return false;
  return (await file.digest("SHA-256")) === sha256;
}

export async function downloadUpdate(release: LatestRelease, onProgress: (fraction: number | null) => void): Promise<File> {
  const dir = updatesDir();
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const file = apkFile(release);
  if (await verified(file, release.sha256)) return file;

  const { data, error } = await supabase.storage.from(APP_RELEASE_BUCKET).createSignedUrl(release.apkPath, 15 * 60);
  if (error || !data?.signedUrl) throw new Error("Couldn't start the download. Check your signal and try again.");

  if (file.exists) file.delete();
  try {
    await File.downloadFileAsync(data.signedUrl, file, {
      idempotent: true,
      onProgress: ({ bytesWritten, totalBytes }) =>
        onProgress(totalBytes > 0 ? bytesWritten / totalBytes : release.sizeBytes ? bytesWritten / release.sizeBytes : null),
    });
  } catch {
    if (file.exists) file.delete();
    throw new Error("The download stopped. Check your signal and try again.");
  }
  if (!(await verified(file, release.sha256))) {
    if (file.exists) file.delete();
    throw new Error("The download was damaged. Try again.");
  }
  return file;
}

export async function openInstaller(file: File): Promise<void> {
  await startActivityAsync("android.intent.action.VIEW", {
    data: file.contentUri,
    type: APK_TYPE,
    flags: FLAG_GRANT_READ_URI_PERMISSION,
  });
}

// Removes downloads for this version or older (left behind after updating).
export function cleanUpDownloads(): void {
  try {
    const dir = updatesDir();
    if (!dir.exists) return;
    for (const entry of dir.list()) {
      const code = Number(/aquafix-capture-(\d+)\.apk$/.exec(entry.uri)?.[1]);
      if (entry instanceof File && (!Number.isInteger(code) || code <= APP_VERSION_CODE)) entry.delete();
    }
  } catch {
    // Cache clean-up is best effort.
  }
}
