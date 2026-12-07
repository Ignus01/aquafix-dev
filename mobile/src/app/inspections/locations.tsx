// Select Location (web/src/app/m/inspections/new/location-picker.tsx):
// active locations with is_asset_manager, by name.
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@powersync/react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { ACTIVE_LOCATIONS_SQL } from "../../queries";
import { CardList, Empty, Header, HomeBar, ListRow, Screen, SearchBox, Section } from "../../ui/components";
import { colors } from "../../ui/theme";

export default function SelectLocation() {
  const { instruction } = useLocalSearchParams<{ instruction?: string }>();
  const { data } = useQuery<{ id: string; name: string }>(ACTIVE_LOCATIONS_SQL);
  const [query, setQuery] = useState("");
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? data.filter((l) => l.name.toLowerCase().includes(q)) : data;
  }, [data, query]);

  return (
    <Screen>
      <Header title="New inspection" back />
      <SearchBox value={query} onChange={setQuery} placeholder="Search location" />
      <CardList
        data={rows}
        keyExtractor={(l) => l.id}
        ListHeaderComponent={<Section>Select location</Section>}
        ListEmptyComponent={<Empty>No locations found</Empty>}
        renderItem={({ item: l }) => (
          <ListRow
            onPress={() => router.push({ pathname: "/inspections/assets", params: { location: l.id, ...(instruction ? { instruction } : {}) } })}
            leading={<Ionicons name="location-outline" size={20} color={colors.muted} />}
            title={l.name}
            chevron
          />
        )}
      />
      <HomeBar />
    </Screen>
  );
}
