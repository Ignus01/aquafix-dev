// Select Asset (web/src/app/m/inspections/new/[locationId]/asset-picker.tsx):
// active assets at the location, by asset type then name, with code and the
// previous inspection date.
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@powersync/react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { LAST_SITE_KEY, setSetting } from "../../db/database";
import { shortDateTime } from "../../domain/dates";
import { useApp } from "../../state/app-context";
import { CardList, Empty, Header, HomeBar, ListRow, RecordId, RowLine, Screen, SearchBox, Section } from "../../ui/components";
import { colors, type } from "../../ui/theme";

type AssetRow = { id: string; name: string; code: string | null; last_inspection_date: string | null; asset_type_name: string | null };

export default function SelectAsset() {
  const { location, instruction } = useLocalSearchParams<{ location: string; instruction?: string }>();
  const { timeZone } = useApp();
  const { data: loc } = useQuery<{ name: string }>("SELECT name FROM location WHERE id = ?", [location]);
  const { data } = useQuery<AssetRow>(
    `SELECT a.id, a.name, a.code, a.last_inspection_date, t.name AS asset_type_name
       FROM asset a LEFT JOIN asset_type t ON t.id = a.asset_type_id
      WHERE a.location_id = ? AND a.active = 1
      ORDER BY t.name COLLATE NOCASE, a.name COLLATE NOCASE`,
    [location],
  );
  const [query, setQuery] = useState("");
  // Remembered for a new stock usage (MWTS spec R4).
  useEffect(() => {
    if (location) void setSetting(LAST_SITE_KEY, location);
  }, [location]);
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? data.filter((a) => [a.name, a.code, a.asset_type_name].some((s) => (s ?? "").toLowerCase().includes(q))) : data;
  }, [data, query]);

  return (
    <Screen>
      <Header title="New inspection" back />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingTop: 16 }}>
        <Ionicons name="location-outline" size={16} color={colors.muted} />
        <Text numberOfLines={1} style={{ flex: 1, ...type.fieldMeta, fontWeight: "600", letterSpacing: 0.45, textTransform: "uppercase", color: colors.muted }}>
          {loc[0]?.name}
        </Text>
      </View>
      <SearchBox value={query} onChange={setQuery} placeholder="Search asset or asset type" />
      <CardList
        data={rows}
        keyExtractor={(a) => a.id}
        ListHeaderComponent={<Section>Select asset</Section>}
        ListEmptyComponent={<Empty>No assets found</Empty>}
        renderItem={({ item: a }) => (
          <ListRow
            onPress={() => router.push({ pathname: "/inspections/capture", params: { asset: a.id, ...(instruction ? { instruction } : {}) } })}
            title={a.name}
            trailing={
              a.code ? (
                <Text style={{ paddingTop: 4 }}>
                  <RecordId>{a.code}</RecordId>
                </Text>
              ) : undefined
            }
            location={a.asset_type_name}
            chevron
          >
            <RowLine muted>
              {a.last_inspection_date ? `Last inspected ${shortDateTime(a.last_inspection_date, timeZone)}` : "Not inspected yet"}
            </RowLine>
          </ListRow>
        )}
      />
      <HomeBar />
    </Screen>
  );
}
