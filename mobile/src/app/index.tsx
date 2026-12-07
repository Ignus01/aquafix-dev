// Home (web/src/app/m/page.tsx): today at a glance (sync state, open
// instructions, sites off), the Needs attention row, the work tiles by role
// and the version footer.
import { Ionicons } from "@expo/vector-icons";
import { usePowerSync, useQuery, useStatus } from "@powersync/react-native";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { APP_VERSION } from "../config";
import { shortDateTime } from "../domain/dates";
import { isInspectionWriter } from "../domain/permissions";
import { LOCATION_STATUS_SQL, OPEN_INSTRUCTIONS_SQL } from "../queries";
import { useApp } from "../state/app-context";
import { LAST_SYNC_KEY, SignOutBlocked, signOutAndWipe } from "../sync/sync-manager";
import { ConfirmDialog, Header, HomeBar, Screen, Section, Tile } from "../ui/components";
import { colors, radius, type } from "../ui/theme";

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
  const { data: instr } = useQuery(OPEN_INSTRUCTIONS_SQL, [user.id]);
  const { data: sites } = useQuery<{ id: string; name: string; is_off: number }>(LOCATION_STATUS_SQL);
  const { data: attention } = useQuery<{ n: number }>("SELECT count(*) AS n FROM needs_attention");
  const { data: lastSync } = useQuery<{ value: string }>("SELECT value FROM app_setting WHERE key = ?", [LAST_SYNC_KEY]);
  const waiting = useWaiting();
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const last = status.lastSyncedAt?.toISOString() ?? lastSync[0]?.value ?? null;
  const attentionCount = attention[0]?.n ?? 0;
  const offSites = sites.filter((l) => l.is_off);
  const on = sites.length - offSites.length;
  const noRole = rolesLoaded && status.hasSynced && !roles.some((r) => r !== "viewer");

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
      <Header title="Today" subtitle={new Date().toLocaleDateString("en-GB", { timeZone, weekday: "long", day: "numeric", month: "long" })} brand />
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        {/* Summary card: sync state and the one number that matters first. */}
        <View style={hero} accessibilityLabel="Today at a glance">
          <Ionicons name="water" size={170} color={colors.onPrimary} style={{ position: "absolute", right: -28, bottom: -30, opacity: 0.14 }} />
          <View style={syncPill}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: status.connected ? "#7ff0c4" : colors.onPrimary }} />
            <Text style={{ color: colors.onPrimary, fontSize: 13 }}>
              {status.connected ? "Online" : "Offline"} · Synced {last ? shortDateTime(last, timeZone) : "never"}
              {waiting > 0 ? ` · ${waiting} waiting` : ""}
            </Text>
          </View>
          <Text style={{ color: colors.onPrimary, opacity: 0.85, ...type.fieldMeta }}>{writer ? "Open instructions" : "Sites operational"}</Text>
          <Text style={{ color: colors.onPrimary, ...type.hero, fontWeight: "700", letterSpacing: -0.5 }}>
            {writer ? instr.length : `${on} of ${sites.length}`}
          </Text>
          <View style={{ flexDirection: "row", gap: 20, marginTop: 10 }}>
            <HeroStat n={on} label="sites on" />
            <HeroStat n={offSites.length} label="sites off" />
            {waiting > 0 && <HeroStat n={waiting} label="to upload" />}
          </View>
        </View>

        {needsSignIn && (
          <Pressable onPress={() => router.push("/reauth")} style={banner(colors.warningSolid)}>
            <Text style={bannerText}>Your session has expired. Tap to sign in again; saved work waits until you do.</Text>
          </Pressable>
        )}
        {captureBlocked && (
          <Pressable onPress={update ? () => router.push("/update") : undefined} disabled={!update} style={banner(colors.dangerSolid)}>
            <Text style={[bannerText, { flex: 1 }]}>
              This version of the app is too old. {update ? "Tap to update it" : "Update it"} to capture again. Saved work still uploads.
            </Text>
            {update && <Ionicons name="chevron-forward" size={20} color={colors.white} />}
          </Pressable>
        )}
        {update && !captureBlocked && (
          <Pressable onPress={() => router.push("/update")} style={banner(colors.infoSolid)} accessibilityRole="button">
            <Ionicons name="cloud-download-outline" size={22} color={colors.white} />
            <Text style={[bannerText, { flex: 1 }]}>Update available: version {update.version}. Tap to install.</Text>
            <Ionicons name="chevron-forward" size={20} color={colors.white} />
          </Pressable>
        )}
        {attentionCount > 0 && (
          <Pressable onPress={() => router.push("/attention")} style={banner(colors.warningSolid)}>
            <Ionicons name="alert-circle" size={22} color={colors.white} />
            <Text style={[bannerText, { flex: 1 }]}>
              {attentionCount} save{attentionCount === 1 ? "" : "s"} need{attentionCount === 1 ? "s" : ""} attention
            </Text>
            <Ionicons name="chevron-forward" size={20} color={colors.white} />
          </Pressable>
        )}
        {noRole && (
          <View style={banner(colors.neutralSolid)}>
            <Text style={bannerText}>Your account has no capture role, so nothing syncs to this phone. Ask an admin for access.</Text>
          </View>
        )}
        {!status.hasSynced && (
          <View style={banner(colors.infoSolid)}>
            <Text style={bannerText}>{status.connected ? "Downloading your data…" : "Waiting for signal to download your data."}</Text>
          </View>
        )}

        {offSites.length > 0 && (
          <Pressable
            onPress={() => router.push("/location-status")}
            accessibilityRole="button"
            style={({ pressed }) => [alertCard, pressed && { backgroundColor: colors.hover }]}
          >
            <View style={{ width: 44, height: 44, borderRadius: radius.card, backgroundColor: colors.dangerBg, alignItems: "center", justifyContent: "center" }}>
              <Ionicons name="business-outline" size={22} color={colors.danger} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ ...type.field, fontWeight: "600", color: colors.ink }}>
                {offSites.length} {offSites.length === 1 ? "site" : "sites"} not operational
              </Text>
              <Text numberOfLines={2} style={{ fontSize: 14, color: colors.muted }}>
                {offSites.map((l) => l.name).join(", ")}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.muted} />
          </Pressable>
        )}

        <Section>Work</Section>
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12, paddingHorizontal: 16 }}>
          {writer && <Tile label="Inspections" meta="Today's inspections" icon="search" onPress={() => router.push("/inspections")} />}
          {writer && <Tile label="Instructions" meta={`${instr.length} open`} icon="clipboard-outline" badge={instr.length} onPress={() => router.push("/instructions")} />}
          <Tile label="Incidents" meta="Report and follow up" icon="warning-outline" onPress={() => router.push("/incidents")} />
          <Tile label="Services" meta="Open services" icon="construct-outline" onPress={() => router.push("/services")} />
          <Tile label="Location Status" meta={`${on} of ${sites.length} on`} icon="business-outline" badge={offSites.length} alert onPress={() => router.push("/location-status")} />
          <Tile label="Stock" meta="Kit and documents" icon="cube-outline" onPress={() => router.push("/stock")} />
        </View>

        <View style={{ alignItems: "center", marginTop: 28, gap: 6 }}>
          <Text style={{ color: colors.faint, fontSize: 14 }}>
            {user.email} · Version {APP_VERSION}
          </Text>
          <Text style={{ color: colors.faint, fontSize: 14 }}>Last synced {last ? shortDateTime(last, timeZone) : "never"}</Text>
          <Pressable onPress={() => setConfirmSignOut(true)} hitSlop={10}>
            <Text style={{ color: colors.primary, fontSize: 16, fontWeight: "600", marginTop: 8 }}>Sign out</Text>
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

function HeroStat({ n, label }: { n: number; label: string }) {
  return (
    <View>
      <Text style={{ color: colors.onPrimary, fontSize: 18, fontWeight: "700" }}>{n}</Text>
      <Text style={{ color: colors.onPrimary, fontSize: 14 }}>{label}</Text>
    </View>
  );
}

const hero = {
  marginHorizontal: 16,
  marginTop: 12,
  borderRadius: radius.hero,
  backgroundColor: colors.primary,
  padding: 16,
  overflow: "hidden",
} as const;
const syncPill = {
  flexDirection: "row",
  alignItems: "center",
  gap: 6,
  alignSelf: "flex-start",
  backgroundColor: "rgba(255,255,255,0.16)",
  borderRadius: radius.pill,
  paddingHorizontal: 10,
  paddingVertical: 3,
  marginBottom: 10,
} as const;
const alertCard = {
  marginHorizontal: 16,
  marginTop: 10,
  flexDirection: "row",
  alignItems: "center",
  gap: 12,
  backgroundColor: colors.card,
  borderRadius: radius.tile,
  borderWidth: 1,
  borderColor: colors.border,
  paddingHorizontal: 14,
  paddingVertical: 12,
} as const;

const banner = (bg: string) =>
  ({
    marginHorizontal: 16,
    marginTop: 10,
    borderRadius: radius.tile,
    backgroundColor: bg,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  }) as const;
const bannerText = { color: colors.white, fontSize: 16, fontWeight: "500" } as const;
