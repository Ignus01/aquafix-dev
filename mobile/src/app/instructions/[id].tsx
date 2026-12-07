// Instruction view (web/src/app/m/instructions/[uid]/page.tsx): its assets,
// not done first, then location, then asset name. Inspect opens the capture
// form with the instruction; Done rows don't open.
import { useQuery } from "@powersync/react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";
import { shortDate } from "../../domain/dates";
import { useApp } from "../../state/app-context";
import { Card, CardList, Chip, Empty, Header, HomeBar, ListRow, RecordId, RowLine, Screen, Section } from "../../ui/components";
import { colors, type } from "../../ui/theme";

type AllocationRow = {
  id: string;
  asset_id: string;
  is_completed: number;
  asset_name: string | null;
  location_name: string | null;
  asset_type_name: string | null;
};

export default function InstructionView() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { timeZone, captureBlocked } = useApp();
  const { data: instr } = useQuery<{
    legacy_uid: number | null;
    name: string;
    comment: string | null;
    required_completed_date: string | null;
    nr_completed: number | null;
    nr_of_allocations: number | null;
  }>("SELECT legacy_uid, name, comment, required_completed_date, nr_completed, nr_of_allocations FROM instruction WHERE id = ?", [id]);
  const { data: allocations } = useQuery<AllocationRow>(
    `SELECT x.id, x.asset_id, x.is_completed, a.name AS asset_name, l.name AS location_name, t.name AS asset_type_name
       FROM instruction_asset_allocation x
       LEFT JOIN asset a ON a.id = x.asset_id
       LEFT JOIN location l ON l.id = a.location_id
       LEFT JOIN asset_type t ON t.id = a.asset_type_id
      WHERE x.instruction_id = ?
      ORDER BY x.is_completed, l.name COLLATE NOCASE, a.name COLLATE NOCASE`,
    [id],
  );
  const i = instr[0];

  return (
    <Screen>
      <Header title="Instruction" back />
      {!i ? (
        <Empty icon="clipboard-outline">This instruction is no longer open.</Empty>
      ) : (
        <CardList
          data={allocations}
          keyExtractor={(a) => a.id}
          ListHeaderComponent={
            <>
              <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
                <Card style={{ padding: 16 }}>
                  <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
                    <Text style={{ flex: 1, ...type.fieldTitle, fontWeight: "600", color: colors.ink }} accessibilityRole="header">
                      {i.name}
                    </Text>
                    {i.legacy_uid !== null && (
                      <Text style={{ paddingTop: 4 }}>
                        <RecordId>{i.legacy_uid}</RecordId>
                      </Text>
                    )}
                  </View>
                  {!!i.comment && <Text style={{ marginTop: 4, ...type.field, color: colors.muted }}>{i.comment}</Text>}
                  <Text style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.divider, ...type.fieldMeta, color: colors.muted }}>
                    Due {shortDate(i.required_completed_date, timeZone)} · {i.nr_completed ?? 0} / {i.nr_of_allocations ?? 0} done
                  </Text>
                </Card>
              </View>
              <Section>Assets</Section>
            </>
          }
          renderItem={({ item: a }) => {
            const done = a.is_completed === 1;
            return (
              <ListRow
                dim={done}
                onPress={
                  done || captureBlocked
                    ? undefined
                    : () => router.push({ pathname: "/inspections/capture", params: { asset: a.asset_id, instruction: id } })
                }
                title={a.asset_name ?? "—"}
                trailing={done ? <Chip tone="success">Done</Chip> : <Chip tone="info">Inspect</Chip>}
                location={a.location_name}
              >
                {!!a.asset_type_name && <RowLine muted>{a.asset_type_name}</RowLine>}
              </ListRow>
            );
          }}
        />
      )}
      <HomeBar />
    </Screen>
  );
}
