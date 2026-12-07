// Whether to offer the APK the admin published (mobile_app_config.latest_*,
// web: Admin → System Settings → Mobile app). Version codes decide it: Android
// only installs an update with a higher code, whatever the version name says.

export type LatestRelease = {
  version: string;
  versionCode: number;
  apkPath: string;
  sha256: string;
  sizeBytes: number | null;
  notes: string | null;
};

export type ConfigRow = {
  latest_version: string | null;
  latest_version_code: number | null;
  latest_apk_path: string | null;
  latest_apk_sha256: string | null;
  latest_apk_size_bytes: number | null;
  latest_release_notes: string | null;
};

// Only the production app installs the published APK: it is built as
// co.aquafix.capture, so a staging or development build (another app id) would
// install it alongside itself instead of updating.
export function availableUpdate(
  row: ConfigRow | undefined,
  currentVersionCode: number,
  appEnv: string,
  platform: string,
): LatestRelease | null {
  if (platform !== "android" || appEnv !== "production" || !row) return null;
  const code = Number(row.latest_version_code);
  if (!row.latest_version || !row.latest_apk_path || !row.latest_apk_sha256 || !Number.isInteger(code)) return null;
  if (code <= currentVersionCode) return null;
  return {
    version: row.latest_version,
    versionCode: code,
    apkPath: row.latest_apk_path,
    sha256: row.latest_apk_sha256.toLowerCase(),
    sizeBytes: row.latest_apk_size_bytes == null ? null : Number(row.latest_apk_size_bytes),
    notes: row.latest_release_notes,
  };
}

export function formatMegabytes(bytes: number | null): string {
  return bytes == null ? "" : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
