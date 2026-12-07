// Location Status (web/src/app/m/location-status/location-status-list.tsx):
// each asset-manager location On / Off, worked out on the phone. An on/off
// summary, then the sites that are off (they need attention), then the rest.
import { useQuery } from "@powersync/react-native";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { LOCATION_STATUS_SQL } from "../queries";
import { Card, Chip, Empty, Header, HomeBar, ListGroup, ListRow, Screen, SearchBox, Section } from "../ui/components";
import { FadeIn } from "../ui/motion";
import { colors, type } from "../ui/theme";

type Site = { id: string; name: string; is_off: number };

export default function LocationStatus() {
  const { data } = useQuery<Site>(LOCATION_STATUS_SQL);
  const [query, setQuery] = useState("");
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? data.filter((l) => l.name.toLowerCase().includes(q)) : data;
  }, [data, query]);

  const on = data.filter((l) => !l.is_off).length;
  const off = data.length - on;
  const offRows = rows.filter((l) => l.is_off);
  const onRows = rows.filter((l) => !l.is_off);

  // Off sites open Incidents (an open incident is what turns a site off).
  const row = (l: Site) => (
    <ListRow
      key={l.id}
      onPress={() => router.push("/incidents")}
      title={l.name}
      trailing={l.is_off ? <Chip tone="danger">Off</Chip> : <Chip tone="success">On</Chip>}
      chevron
    />
  );

  return (
    <Screen>
      <Header title="Location status" />
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
        {data.length > 0 && (
          <FadeIn style={{ paddingHorizontal: 16, paddingTop: 16 }}>
            <Card style={{ padding: 16 }}>
              <Text style={{ ...type.title, fontWeight: "600", color: colors.ink }} accessibilityRole="header">
                {on} of {data.length} operational
              </Text>
              <View style={{ flexDirection: "row", height: 10, gap: 2, borderRadius: 5, overflow: "hidden", marginTop: 12, marginBottom: 8 }}>
                {on > 0 && <View style={{ flex: on, backgroundColor: colors.successSolid }} />}
                {off > 0 && <View style={{ flex: off, backgroundColor: colors.dangerSolid }} />}
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ ...type.caption, color: colors.muted }}>{on} on</Text>
                <Text style={{ ...type.caption, color: colors.muted }}>{off} off</Text>
              </View>
            </Card>
          </FadeIn>
        )}
        <SearchBox value={query} onChange={setQuery} placeholder="Search location" />
        {rows.length === 0 && <Empty>No locations found</Empty>}
        {offRows.length > 0 && (
          <>
            <Section>Not operational</Section>
            <ListGroup>{offRows.map(row)}</ListGroup>
          </>
        )}
        {onRows.length > 0 && (
          <>
            <Section>Operational</Section>
            <ListGroup>{onRows.map(row)}</ListGroup>
          </>
        )}
      </ScrollView>
      <HomeBar />
    </Screen>
  );
}
