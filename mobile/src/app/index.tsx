// Home (web/src/app/m/page.tsx): AquaFix wordmark and sync state in the
// title bar, the today card (open instructions, inspected today, sites on /
// off), banners (sites off, needs attention, session, version, role), the
// work tiles by role and the version footer.
import { usePowerSync, useQuery, useStatus } from "@powersync/react-native";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { APP_VERSION } from "../config";
import { shortDateTime, startOfTodayIso } from "../domain/dates";
import { isInspectionWriter } from "../domain/permissions";
import { LOCATION_STATUS_SQL, OPEN_INSTRUCTIONS_SQL } from "../queries";
import { useApp } from "../state/app-context";
import { LAST_SYNC_KEY, SignOutBlocked, signOutAndWipe } from "../sync/sync-manager";
import { Banner, Card, ConfirmDialog, Header, HomeBar, Screen, Section, Tile } from "../ui/components";
import { FadeIn } from "../ui/motion";
import { colors, onChrome, type } from "../ui/theme";

// Transactions waiting to upload (one per Save).
function useWaiting(): number {
  const db = usePowerSync();
  const status = useStatus();
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    const read = async () => {
      try {
        const row = await db.getOptional<{ n: number }>("SELECT count(DISTINCT tx_id) AS n FROM ps_crud");
        if (live) setN(row?.n ?? 0);
      } catch {
        const stats = await db.getUploadQueueStats();
        if (live) setN(stats.count);
      }
    };
    void read();
    const dispose = db.onChange({ onChange: () => void read() }, { throttleMs: 500 });
    const timer = setInterval(read, 5000);
    return () => {
      live = false;
      dispose();
      clearInterval(timer);
    };
  }, [db, status.uploading, status.lastSyncedAt]);
  return n;
}

export default function Home() {
  const db = usePowerSync();
  const { user, roles, rolesLoaded, timeZone, captureBlocked, needsSignIn, update } = useApp();
  const status = useStatus();
  const writer = isInspectionWriter(roles);
  const since = useMemo(() => startOfTodayIso(timeZone), [timeZone]);
  const { data: instr } = useQuery(OPEN_INSTRUCTIONS_SQL, [user.id]);
  const { data: sites } = useQuery<{ id: string; name: string; is_off: number }>(LOCATION_STATUS_SQL);
  // Same rows as the Inspections tab (mine, since midnight in the app zone).
  const { data: inspected } = useQuery<{ n: number }>(
    "SELECT count(*) AS n FROM inspection_activity WHERE created_by = ? AND julianday(inspection_date) >= julianday(?)",
    [user.id, since],
  );
  const { data: attention } = useQuery<{ n: number }>("SELECT count(*) AS n FROM needs_attention");
  const { data: lastSync } = useQuery<{ value: string }>("SELECT value FROM app_setting WHERE key = ?", [LAST_SYNC_KEY]);
  const waiting = useWaiting();
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const last = status.lastSyncedAt?.toISOString() ?? lastSync[0]?.value ?? null;
  const attentionCount = attention[0]?.n ?? 0;
  const offSites = sites.filter((l) => l.is_off);
  const off = offSites.length;
  const on = sites.length - off;
  const noRole = rolesLoaded && status.hasSynced && !roles.some((r) => r !== "viewer");
  const today = new Date().toLocaleDateString("en-GB", { timeZone, weekday: "long", day: "numeric", month: "long" });

  // Only figures the phone really has (PWA page.tsx).
  const stats: { label: string; value: number; bad?: boolean }[] = [];
  if (writer) stats.push({ label: "inspected today", value: inspected[0]?.n ?? 0 });
  stats.push({ label: "sites on", value: on });
  stats.push({ label: off === 1 ? "site off" : "sites off", value: off, bad: off > 0 });
  const headline = writer ? plural(instr.length, "instruction open", "instructions open") : `${on} of ${sites.length} sites operational`;

  // Sync state on the title bar: green when online and nothing waits.
  const sync = !status.connected
    ? { dot: onChrome.warning, text: "Offline" }
    : waiting > 0
      ? { dot: onChrome.warning, text: `${waiting} to upload` }
      : { dot: onChrome.success, text: "Synced" };

  async function signOut() {
    setConfirmSignOut(false);
    try {
      await signOutAndWipe(db);
      // The root layout shows sign-in once the owner is cleared.
    } catch (e) {
      Alert.alert("Can't sign out yet", e instanceof SignOutBlocked ? e.message : "Sign-out failed. Try again.");
    }
  }

  return (
    <Screen>
      <Header
        title="Home"
        brand
        right={
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }} accessible accessibilityLabel={`Sync: ${sync.text}`}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: sync.dot }} />
            <Text style={{ ...type.caption, color: colors.chromeMuted }}>{sync.text}</Text>
          </View>
        }
      />
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <FadeIn style={{ paddingHorizontal: 16, paddingTop: 16 }}>
          <Card style={{ padding: 16 }}>
            <Text style={{ ...type.caption, color: colors.muted }}>{today}</Text>
            <Text style={{ ...type.display, fontWeight: "700", color: colors.ink }} accessibilityRole="header">
              {headline}
            </Text>
            <View style={{ flexDirection: "row", marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.divider }}>
              {stats.map((st) => (
                <View key={st.label} style={{ flex: 1 }} accessible accessibilityLabel={`${st.value} ${st.label}`}>
                  <Text style={{ ...type.title, fontWeight: "600", color: st.bad ? colors.danger : colors.ink }}>{st.value}</Text>
                  <Text style={{ ...type.caption, color: colors.muted }}>{st.label}</Text>
                </View>
              ))}
            </View>
          </Card>

          {off > 0 && (
            <Banner tone="danger" icon="warning-outline" title={plural(off, "site not operational", "sites not operational")} onPress={() => router.push("/location-status")}>
              {offSites.map((l) => l.name).join(", ")}
            </Banner>
          )}
          {attentionCount > 0 && (
            <Banner
              tone="warning"
              icon="alert-circle-outline"
              title={`${attentionCount} save${attentionCount === 1 ? "" : "s"} need${attentionCount === 1 ? "s" : ""} attention`}
              onPress={() => router.push("/attention")}
            >
              The server refused them. Open to fix or discard.
            </Banner>
          )}
          {needsSignIn && (
            <Banner tone="warning" icon="key-outline" title="Your session has expired" onPress={() => router.push("/reauth")}>
              Tap to sign in again; saved work waits until you do.
            </Banner>
          )}
          {captureBlocked && (
            <Banner
              tone="danger"
              icon="cloud-download-outline"
              title="This version of the app is too old"
              onPress={update ? () => router.push("/update") : undefined}
            >
              {update ? "Tap to update it" : "Update it"} to capture again. Saved work still uploads.
            </Banner>
          )}
          {update && !captureBlocked && (
            <Banner tone="info" icon="cloud-download-outline" title={`Update available: version ${update.version}`} onPress={() => router.push("/update")}>
              Tap to download and install.
            </Banner>
          )}
          {noRole && (
            <Banner tone="neutral" icon="person-outline" title="No capture role">
              Nothing syncs to this phone. Ask an admin for access.
            </Banner>
          )}
          {!status.hasSynced && (
            <Banner tone="info" icon="cloud-outline" title={status.connected ? "Downloading your data…" : "Waiting for signal"}>
              {status.connected ? "This can take a minute the first time." : "Your data downloads once the phone is online."}
            </Banner>
          )}
        </FadeIn>

        <Section>Work</Section>
        <FadeIn style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12, paddingHorizontal: 16 }}>
          {writer && <Tile label="Inspections" icon="search" onPress={() => router.push("/inspections")} />}
          {writer && <Tile label="Instructions" icon="clipboard-outline" badge={instr.length} badgeLabel="waiting" onPress={() => router.push("/instructions")} />}
          <Tile label="Incidents" icon="warning-outline" onPress={() => router.push("/incidents")} />
          <Tile label="Services" icon="construct-outline" onPress={() => router.push("/services")} />
          <Tile label="Sites" icon="business-outline" badge={off} badgeLabel={off === 1 ? "site off" : "sites off"} alert onPress={() => router.push("/location-status")} />
          <Tile label="Stock" icon="cube-outline" onPress={() => router.push("/stock")} />
        </FadeIn>

        <View style={{ alignItems: "center", marginTop: 28, gap: 4 }}>
          <Text style={{ color: colors.faint, ...type.caption }}>
            {user.email} · Version {APP_VERSION}
          </Text>
          <Text style={{ color: colors.faint, ...type.caption }}>Last synced {last ? shortDateTime(last, timeZone) : "never"}</Text>
          <Pressable
            onPress={() => setConfirmSignOut(true)}
            accessibilityRole="button"
            style={({ pressed }) => ({ marginTop: 6, minHeight: 48, paddingHorizontal: 16, justifyContent: "center", borderRadius: 12, backgroundColor: pressed ? colors.primarySoft : "transparent" })}
          >
            <Text style={{ color: colors.primary, ...type.field, fontWeight: "600" }}>Sign out</Text>
          </Pressable>
        </View>
      </ScrollView>
      <ConfirmDialog
        open={confirmSignOut}
        title="Sign out"
        message="Signing out removes all data from this phone. Saves that haven't uploaded must finish first."
        proceedLabel="Sign out"
        onProceed={signOut}
        onCancel={() => setConfirmSignOut(false)}
      />
      <HomeBar />
    </Screen>
  );
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
