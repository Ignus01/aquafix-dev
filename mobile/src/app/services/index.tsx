// Services (web/src/app/m/services/service-list.tsx): open services,
// soonest due first, read-only.
import { useQuery } from "@powersync/react-native";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { shortDate, toDate } from "../../domain/dates";
import { SERVICE_TYPE_LABELS } from "../../queries";
import { useApp } from "../../state/app-context";
import { CardList, Empty, Header, HomeBar, ListRow, RecordId, RowLine, Screen, SearchBox, Section, StatusPill } from "../../ui/components";

type ServiceRow = { id: string; service_type: string; due_date: string | null; asset_name: string | null; asset_code: string | null; supplier_name: string | null };

export default function Services() {
  const { timeZone } = useApp();
  const { data } = useQuery<ServiceRow>(
    `SELECT s.id, s.service_type, s.due_date, a.name AS asset_name, a.code AS asset_code, o.name AS supplier_name
       FROM service s
       LEFT JOIN asset a ON a.id = s.asset_id
       LEFT JOIN organisation o ON o.id = s.supplier_id
      WHERE s.is_completed = 0
      ORDER BY julianday(s.due_date)`,
  );
  const [query, setQuery] = useState("");
  const [now] = useState(() => Date.now());
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? data.filter((s) => [s.asset_name, s.asset_code, SERVICE_TYPE_LABELS[s.service_type], s.supplier_name].some((v) => (v ?? "").toLowerCase().includes(q)))
      : data;
  }, [data, query]);

  return (
    <Screen>
      <Header title="Services" back />
      <SearchBox value={query} onChange={setQuery} placeholder="Asset, type or supplier" />
      <CardList
        data={rows}
        keyExtractor={(s) => s.id}
        ListHeaderComponent={rows.length > 0 ? <Section>Open, soonest due first</Section> : undefined}
        ListEmptyComponent={<Empty icon="construct-outline">No open services</Empty>}
        renderItem={({ item: s }) => {
          const overdue = !!s.due_date && toDate(s.due_date).getTime() < now;
          return (
            <ListRow
              onPress={() => router.push({ pathname: "/services/[id]", params: { id: s.id } })}
              title={s.asset_name ?? "—"}
              trailing={overdue ? <StatusPill status="overdue" /> : <StatusPill status="open" />}
              location={SERVICE_TYPE_LABELS[s.service_type] ?? s.service_type}
              time={`Due ${shortDate(s.due_date, timeZone)}`}
            >
              {(s.asset_code || s.supplier_name) && (
                <RowLine muted>
                  {s.asset_code ? <RecordId>{s.asset_code}</RecordId> : null}
                  {s.asset_code && s.supplier_name ? " · " : ""}
                  {s.supplier_name ?? ""}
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
