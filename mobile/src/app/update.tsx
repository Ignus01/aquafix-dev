// Update the app: download the APK the admin published (web: Admin → System
// Settings → Mobile app) and open Android's installer. Reached from the
// "Update available" banner on Home.
import { useStatus } from "@powersync/react-native";
import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { APP_VERSION } from "../config";
import { formatMegabytes } from "../domain/update";
import { cleanUpDownloads, downloadUpdate, openInstaller } from "../lib/app-update";
import { useApp } from "../state/app-context";
import { Button, Card, ErrorBox, FormFooter, Header, Screen } from "../ui/components";
import { colors, radius, type } from "../ui/theme";

type Phase = { kind: "idle" } | { kind: "downloading"; fraction: number | null } | { kind: "installing" };

export default function Update() {
  const { update, captureBlocked } = useApp();
  const status = useStatus();
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    cleanUpDownloads();
  }, []);

  async function start() {
    if (!update) return;
    setError(null);
    setPhase({ kind: "downloading", fraction: 0 });
    try {
      const file = await downloadUpdate(update, (fraction) => setPhase({ kind: "downloading", fraction }));
      setPhase({ kind: "installing" });
      await openInstaller(file);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The update failed. Try again.");
    } finally {
      setPhase({ kind: "idle" });
    }
  }

  const busy = phase.kind !== "idle";
  const label =
    phase.kind === "downloading"
      ? `Downloading… ${phase.fraction == null ? "" : `${Math.round(phase.fraction * 100)}%`}`
      : phase.kind === "installing"
        ? "Opening installer…"
        : "Download and install";

  return (
    <Screen>
      <Header title="Update the app" back />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
        {!update ? (
          <Card>
            <Text style={{ ...type.field, color: colors.ink }}>This app is up to date ({APP_VERSION}).</Text>
          </Card>
        ) : (
          <>
            <Card>
              <Text style={{ ...type.fieldMeta, color: colors.muted }}>New version</Text>
              <Text style={{ fontSize: 28, fontWeight: "700", color: colors.ink }}>{update.version}</Text>
              <Text style={{ ...type.fieldMeta, color: colors.muted }}>
                You have {APP_VERSION}
                {update.sizeBytes ? ` · Download ${formatMegabytes(update.sizeBytes)}` : ""}
              </Text>
              {update.notes ? <Text style={{ ...type.field, color: colors.ink, marginTop: 12 }}>{update.notes}</Text> : null}
            </Card>
            {captureBlocked && (
              <ErrorBox>This version of the app is too old to capture. Update it to carry on; saved work still uploads.</ErrorBox>
            )}
            <View style={{ borderRadius: radius.card, backgroundColor: colors.infoBg, padding: 14, gap: 6 }}>
              <Text style={{ fontSize: 15, color: colors.ink }}>
                After the download, Android asks you to install. The first time, it may ask you to allow installs from AquaFix
                Capture: tap Settings, switch it on, then go back.
              </Text>
              <Text style={{ fontSize: 15, color: colors.ink }}>Your saved work stays on the phone and keeps uploading after the update.</Text>
              {!status.connected && <Text style={{ fontSize: 15, color: colors.ink }}>You are offline. Connect to download the update.</Text>}
            </View>
            {phase.kind === "downloading" && (
              <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: "hidden" }}>
                <View style={{ height: 8, width: `${Math.round((phase.fraction ?? 0) * 100)}%`, backgroundColor: colors.primary }} />
              </View>
            )}
            <ErrorBox>{error}</ErrorBox>
          </>
        )}
      </ScrollView>
      {update && (
        <FormFooter>
          <Button title={label} disabled={busy} onPress={() => void start()} style={{ flex: 1 }} icon="download-outline" />
        </FormFooter>
      )}
    </Screen>
  );
}
