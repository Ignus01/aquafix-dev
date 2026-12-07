// Instructions (web/src/app/m/instructions/page.tsx): my open instructions
// by due date, overdue flagged. The second view of the Inspect tab.
import { useQuery } from "@powersync/react-native";
import { router } from "expo-router";
import { useMemo } from "react";
import { dayOf, shortDate, startOfTodayIso, todayInZone } from "../../domain/dates";
import { OPEN_INSTRUCTIONS_SQL } from "../../queries";
import { useApp } from "../../state/app-context";
import { CardList, Empty, Header, HomeBar, ListRow, RecordId, RowLine, RowNote, Screen, Section, Segments, StatusPill } from "../../ui/components";

type InstructionRow = {
  id: string;
  legacy_uid: number | null;
  name: string;
  comment: string | null;
  status: string;
  nr_of_allocations: number | null;
  nr_completed: number | null;
  required_completed_date: string | null;
};

export default function Instructions() {
  const { user, timeZone } = useApp();
  const { data } = useQuery<InstructionRow>(OPEN_INSTRUCTIONS_SQL, [user.id]);
  const since = useMemo(() => startOfTodayIso(timeZone), [timeZone]);
  const { data: today } = useQuery<{ n: number }>(
    "SELECT count(*) AS n FROM inspection_activity WHERE created_by = ? AND julianday(inspection_date) >= julianday(?)",
    [user.id, since],
  );
  const todayDay = todayInZone(timeZone);

  return (
    <Screen>
      <Header title="Inspections" />
      <Segments
        items={[
          { label: `Today · ${today[0]?.n ?? 0}`, on: false, onPress: () => router.replace("/inspections") },
          { label: `Instructions · ${data.length}`, on: true, onPress: () => undefined },
        ]}
      />
      <CardList
        data={data}
        keyExtractor={(i) => i.id}
        ListHeaderComponent={data.length > 0 ? <Section>Assigned to me</Section> : undefined}
        ListEmptyComponent={<Empty icon="clipboard-outline">No open instructions</Empty>}
        renderItem={({ item: i }) => {
          const due = i.required_completed_date ? dayOf(i.required_completed_date, timeZone) : null;
          const overdue = !!due && due < todayDay;
          return (
            <ListRow
              onPress={() => router.push({ pathname: "/instructions/[id]", params: { id: i.id } })}
              title={i.name}
              trailing={overdue ? <StatusPill status="overdue" /> : <StatusPill status={i.status} />}
              location={`${i.nr_completed ?? 0} / ${i.nr_of_allocations ?? 0} done`}
              time={due === todayDay ? "Due today" : `Due ${shortDate(i.required_completed_date, timeZone)}`}
            >
              {!!i.comment && <RowNote>{i.comment}</RowNote>}
              {i.legacy_uid !== null && (
                <RowLine muted>
                  <RecordId>{i.legacy_uid}</RecordId>
                </RowLine>
              )}
            </ListRow>
          );
        }}
      />
      <HomeBar />
    </Screen>
  );
}
