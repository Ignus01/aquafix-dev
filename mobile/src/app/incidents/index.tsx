// Incidents (web/src/app/m/incidents/incident-list.tsx): every open
// incident plus mine completed in the last 7 days, "Only my incidents"
// (on by default for non-admin writers), search on location / type / comment.
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@powersync/react-native";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { dayOf, sevenDayWindowStart, shortDateTime } from "../../domain/dates";
import { isIncidentAdmin, isIncidentWriter } from "../../domain/permissions";
import { useApp } from "../../state/app-context";
import { CardList, Empty, Header, HomeBar, NewButton, Row, Screen, SearchBox, StatusPill } from "../../ui/components";
import { colors, radius, type } from "../../ui/theme";

type IncidentRow = {
  id: string;
  reference: number | null;
  incident_date: string;
  status: string;
  completed_at: string | null;
  comment: string;
  created_by: string | null;
  location_name: string | null;
  type_name: string | null;
  created_by_name: string | null;
};

const INCIDENT_LIST_SQL = `
  SELECT i.id, i.reference, i.incident_date, i.status, i.completed_at, coalesce(i.comment, '') AS comment, i.created_by,
         l.name AS location_name, t.name AS type_name, p.username AS created_by_name
    FROM incident i
    LEFT JOIN location l ON l.id = i.location_id
    LEFT JOIN incident_type t ON t.id = i.incident_type_id
    LEFT JOIN profiles p ON p.id = i.created_by
   ORDER BY julianday(i.incident_date) DESC`;

function FilterChip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={({ pressed }) => ({
        height: 40,
        paddingHorizontal: 16,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: on ? colors.ink : colors.border,
        backgroundColor: on ? colors.ink : pressed ? colors.hover : colors.card,
        justifyContent: "center",
      })}
    >
      <Text style={{ fontSize: 15, fontWeight: "500", color: on ? colors.page : colors.ink }}>{label}</Text>
    </Pressable>
  );
}

export default function Incidents() {
  const { user, roles, timeZone, captureBlocked } = useApp();
  const { data } = useQuery<IncidentRow>(INCIDENT_LIST_SQL);
  const [query, setQuery] = useState("");
  const [mine, setMine] = useState(!isIncidentAdmin(roles) && isIncidentWriter(roles));
  const windowStart = sevenDayWindowStart(timeZone);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.filter((i) => {
      if (i.status === "completed") {
        if (i.created_by !== user.id) return false;
        if (!i.completed_at || dayOf(i.completed_at, timeZone) < windowStart) return false;
      }
      if (mine && i.created_by !== user.id) return false;
      if (!q) return true;
      return [i.location_name, i.type_name, i.comment].some((s) => (s ?? "").toLowerCase().includes(q));
    });
  }, [data, query, mine, user.id, timeZone, windowStart]);

  return (
    <Screen>
      <Header title="Incidents" large />
      <SearchBox value={query} onChange={setQuery} placeholder="Location, type or comment" />
      {/* Same toggle as before ("Only my incidents"), drawn as filter chips. */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingBottom: 8 }}>
        <FilterChip label="All" on={!mine} onPress={() => setMine(false)} />
        <FilterChip label="Only mine" on={mine} onPress={() => setMine(true)} />
        <Text style={{ marginLeft: "auto", fontSize: 14, color: colors.muted }}>{rows.length} shown</Text>
      </View>
      <View style={{ flex: 1 }}>
        <CardList
          data={rows}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ paddingBottom: 96 }}
          ListEmptyComponent={<Empty>No incidents</Empty>}
          renderItem={({ item: i }) => (
            // Where, what and how far along first; the note and who after
            // (same layout as the PWA list).
            <Row onPress={() => router.push({ pathname: "/incidents/[id]", params: { id: i.id } })}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <Ionicons name="location-outline" size={14} color={colors.muted} />
                <Text numberOfLines={1} style={{ flex: 1, fontSize: 14, fontWeight: "500", color: colors.muted }}>
                  {i.location_name}
                </Text>
                <Text style={{ fontSize: 14, color: colors.muted }}>{shortDateTime(i.incident_date, timeZone)}</Text>
              </View>
              <Text numberOfLines={2} style={{ ...type.field, fontWeight: "600", color: colors.ink, marginTop: 2 }}>
                {i.type_name}
              </Text>
              {i.comment ? (
                <Text numberOfLines={2} style={{ ...type.fieldMeta, color: colors.muted, marginTop: 2 }}>
                  {i.comment}
                </Text>
              ) : null}
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 }}>
                <StatusPill status={i.status} />
                <Text numberOfLines={1} style={{ flex: 1, fontSize: 14, color: colors.muted }}>
                  {i.created_by_name ?? "—"}
                </Text>
              </View>
            </Row>
          )}
        />
        {isIncidentWriter(roles) && !captureBlocked && <NewButton onPress={() => router.push("/incidents/new")} />}
      </View>
      <HomeBar />
    </Screen>
  );
}
