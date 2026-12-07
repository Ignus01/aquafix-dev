import { describe, expect, it } from "vitest";
import { availableUpdate, type ConfigRow } from "./update";

const row: ConfigRow = {
  latest_version: "1.2.0",
  latest_version_code: 3,
  latest_apk_path: "3/abc.apk",
  latest_apk_sha256: "AB".repeat(32),
  latest_apk_size_bytes: 1048576,
  latest_release_notes: "Faster sync",
};

describe("availableUpdate", () => {
  it("offers a release with a higher version code to the production Android app", () => {
    expect(availableUpdate(row, 2, "production", "android")).toEqual({
      version: "1.2.0",
      versionCode: 3,
      apkPath: "3/abc.apk",
      sha256: "ab".repeat(32),
      sizeBytes: 1048576,
      notes: "Faster sync",
    });
  });

  it("offers nothing when this build is already that version or newer", () => {
    expect(availableUpdate(row, 3, "production", "android")).toBeNull();
    expect(availableUpdate(row, 4, "production", "android")).toBeNull();
  });

  it("offers nothing to staging or development builds, or on iOS", () => {
    expect(availableUpdate(row, 2, "staging", "android")).toBeNull();
    expect(availableUpdate(row, 2, "development", "android")).toBeNull();
    expect(availableUpdate(row, 2, "production", "ios")).toBeNull();
  });

  it("offers nothing when no release has been published", () => {
    expect(availableUpdate(undefined, 2, "production", "android")).toBeNull();
    expect(
      availableUpdate({ ...row, latest_version: null, latest_version_code: null, latest_apk_path: null }, 2, "production", "android"),
    ).toBeNull();
  });
});
