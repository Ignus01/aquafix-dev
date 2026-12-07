// Location Status (web/src/app/m/location-status/location-status-list.tsx):
// each asset-manager location On / Off, worked out on the phone.
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@powersync/react-native";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { LOCATION_STATUS_SQL } from "../queries";
import { Card, CardList, Header, HomeBar, Row, Screen, SearchBox } from "../ui/components";
import { colors, type } from "../ui/theme";

export default function LocationStatus() {
  const { data } = useQuery<{ id: string; name: string; is_off: number }>(LOCATION_STATUS_SQL);
  const [query, setQuery] = useState("");
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? data.filter((l) => l.name.toLowerCase().includes(q)) : data;
  }, [data, query]);

  const onCount = data.filter((l) => !l.is_off).length;
  const offCount = data.length - onCount;
  // Off first (they need attention), each group in its own card.
  const sorted = useMemo(() => [...rows.filter((l) => l.is_off), ...rows.filter((l) => !l.is_off)], [rows]);

  return (
    <Screen>
      <Header title="Sites" subtitle="Location status" large />
      <CardList
        data={sorted}
        keyExtractor={(l) => l.id}
        ListHeaderComponent={
          <>
            <Card style={{ marginHorizontal: 16, marginTop: 8, padding: 16 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
                <Text style={{ ...type.title, fontWeight: "700", color: colors.ink }}>
                  {onCount} of {data.length}
                </Text>
                <Text style={{ fontSize: 14, color: colors.muted }}>operational</Text>
              </View>
              <View style={{ flexDirection: "row", height: 8, gap: 2, borderRadius: 4, overflow: "hidden", marginTop: 10, marginBottom: 6, backgroundColor: colors.divider }}>
                {onCount > 0 && <View style={{ flex: onCount, backgroundColor: colors.success }} />}
                {offCount > 0 && <View style={{ flex: offCount, backgroundColor: colors.danger }} />}
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ fontSize: 14, color: colors.muted }}>{onCount} on</Text>
                <Text style={{ fontSize: 14, color: colors.muted }}>{offCount} off</Text>
              </View>
            </Card>
            <SearchBox value={query} onChange={setQuery} placeholder="Search Location" />
          </>
        }
        ListEmptyComponent={<Text style={{ padding: 24, fontSize: 18, color: colors.muted }}>No locations found.</Text>}
        renderItem={({ item: l }) => (
          <Row style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 }}>
            {/* Status dot with a soft halo; the word is said too, not only colour. */}
            <View style={{ width: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: l.is_off ? colors.dangerBg : colors.successBg }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: l.is_off ? colors.danger : colors.success }} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ ...type.field, fontWeight: "600", color: colors.ink }}>{l.name}</Text>
              <Text style={{ fontSize: 14, color: l.is_off ? colors.danger : colors.muted, fontWeight: l.is_off ? "500" : "400" }}>{l.is_off ? "Off" : "On"}</Text>
            </View>
            <Pressable
              onPress={() => router.push("/incidents")}
              accessibilityLabel={`Incidents for ${l.name}`}
              accessibilityRole="button"
              style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? colors.primarySoft : "transparent" })}
            >
              <Ionicons name="pricetags-outline" size={22} color={colors.primary} />
            </Pressable>
          </Row>
        )}
      />
      <HomeBar />
    </Screen>
  );
}
