// Inspection Overview (web/src/app/m/inspections/overview.tsx): my
// activities from today, newest first, search on location / asset / asset
// type, grading pill. Tap opens Edit; New opens Select Location. Today /
// Instructions segments switch between the two views of the Inspect tab.
import { useQuery } from "@powersync/react-native";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { View } from "react-native";
import { shortDateTime, startOfTodayIso } from "../../domain/dates";
import { OPEN_INSTRUCTIONS_SQL } from "../../queries";
import { useApp } from "../../state/app-context";
import { CardList, Empty, GradingPill, Header, HomeBar, ListRow, NewButton, RowLine, RowTime, Screen, SearchBox, Section, Segments } from "../../ui/components";

type ActivityRow = {
  id: string;
  inspection_date: string;
  asset_name: string | null;
  location_name: string | null;
  asset_type_name: string | null;
  grading_name: string | null;
  hex: string | null;
};

export default function InspectionOverview() {
  const { user, timeZone, captureBlocked } = useApp();
  const since = useMemo(() => startOfTodayIso(timeZone), [timeZone]);
  const { data } = useQuery<ActivityRow>(
    `SELECT a.id, a.inspection_date, s.name AS asset_name, l.name AS location_name, t.name AS asset_type_name,
            g.name AS grading_name, c.hex_colour AS hex
       FROM inspection_activity a
       LEFT JOIN asset s ON s.id = a.asset_id
       LEFT JOIN location l ON l.id = s.location_id
       LEFT JOIN asset_type t ON t.id = s.asset_type_id
       LEFT JOIN grading g ON g.id = a.grading_id
       LEFT JOIN colour_container c ON c.id = g.colour_container_id
      WHERE a.created_by = ? AND julianday(a.inspection_date) >= julianday(?)
      ORDER BY julianday(a.inspection_date) DESC`,
    [user.id, since],
  );
  const { data: instr } = useQuery<{ id: string }>(OPEN_INSTRUCTIONS_SQL, [user.id]);
  const [query, setQuery] = useState("");
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data;
    return data.filter((a) => [a.location_name, a.asset_name, a.asset_type_name].some((x) => (x ?? "").toLowerCase().includes(q)));
  }, [data, query]);

  return (
    <Screen>
      <Header title="Inspections" />
      <SearchBox value={query} onChange={setQuery} placeholder="Location, asset or asset type" />
      <Segments
        items={[
          { label: `Today · ${data.length}`, on: true, onPress: () => undefined },
          { label: `Instructions · ${instr.length}`, on: false, onPress: () => router.replace("/instructions") },
        ]}
      />
      <View style={{ flex: 1 }}>
        <CardList
          data={rows}
          keyExtractor={(a) => a.id}
          contentContainerStyle={{ paddingBottom: 96 }}
          ListHeaderComponent={rows.length > 0 ? <Section>Taken today</Section> : undefined}
          ListEmptyComponent={<Empty icon="search">No inspections have been taken today</Empty>}
          renderItem={({ item: a }) => (
            <ListRow
              onPress={() => router.push({ pathname: "/inspections/capture", params: { activity: a.id } })}
              title={a.asset_name ?? "—"}
              trailing={<RowTime>{shortDateTime(a.inspection_date, timeZone).split(" ").pop()}</RowTime>}
              location={a.location_name}
            >
              {!!a.asset_type_name && <RowLine>{a.asset_type_name}</RowLine>}
              {a.grading_name && (
                <View style={{ marginTop: 8 }}>
                  <GradingPill name={a.grading_name} hex={a.hex} />
                </View>
              )}
            </ListRow>
          )}
        />
        {!captureBlocked && <NewButton onPress={() => router.push("/inspections/locations")} />}
      </View>
      <HomeBar />
    </Screen>
  );
}
