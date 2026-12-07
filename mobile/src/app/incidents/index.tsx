// Incidents (web/src/app/m/incidents/incident-list.tsx): every open
// incident plus mine completed in the last 7 days, "Only my incidents"
// (on by default for non-admin writers), search on location / type / comment.
import { useQuery } from "@powersync/react-native";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { dayOf, sevenDayWindowStart, shortDateTime } from "../../domain/dates";
import { isIncidentAdmin, isIncidentWriter } from "../../domain/permissions";
import { useApp } from "../../state/app-context";
import { CardList, Empty, Header, HomeBar, ListRow, NewButton, RecordId, RowLine, RowNote, Screen, SearchBox, Section, Segments, StatusPill } from "../../ui/components";
import { colors, type } from "../../ui/theme";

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
      <Header title="Incidents" />
      <SearchBox value={query} onChange={setQuery} placeholder="Location, incident type or comment" />
      {/* Same toggle as before ("Only my incidents"), drawn as segments. */}
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <View style={{ flex: 1 }}>
          <Segments
            items={[
              { label: "All", on: !mine, onPress: () => setMine(false) },
              { label: "Only mine", on: mine, onPress: () => setMine(true) },
            ]}
          />
        </View>
        <Text style={{ paddingRight: 16, paddingTop: 12, ...type.caption, color: colors.muted }}>{rows.length} shown</Text>
      </View>
      <View style={{ flex: 1 }}>
        <CardList
          data={rows}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ paddingBottom: 96 }}
          ListHeaderComponent={rows.length > 0 ? <Section>Today and open</Section> : undefined}
          ListEmptyComponent={<Empty>No incidents</Empty>}
          renderItem={({ item: i }) => (
            // Same layout as the PWA list: what + status, WHERE + when, who
            // and the record ID, then the note.
            <ListRow
              onPress={() => router.push({ pathname: "/incidents/[id]", params: { id: i.id } })}
              title={i.type_name ?? "—"}
              trailing={<StatusPill status={i.status} />}
              location={i.location_name}
              time={shortDateTime(i.incident_date, timeZone)}
            >
              <RowLine>
                {i.created_by_name ?? "—"}
                {i.reference !== null ? (
                  <>
                    {" · "}
                    <RecordId>{i.reference}</RecordId>
                  </>
                ) : null}
              </RowLine>
              {!!i.comment && <RowNote>{i.comment}</RowNote>}
            </ListRow>
          )}
        />
        {isIncidentWriter(roles) && !captureBlocked && <NewButton onPress={() => router.push("/incidents/new")} />}
      </View>
      <HomeBar />
    </Screen>
  );
}
