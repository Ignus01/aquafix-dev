// Stock on hand (MWTS distribution): what is in my kit, or any other kit or
// store, from the phone's copy of storage_area_stock — offline too.
import { useQuery } from "@powersync/react-native";
import { useState } from "react";
import { Text, View } from "react-native";
import { todayInZone } from "../../domain/dates";
import { useApp } from "../../state/app-context";
import { CardList, Chip, Empty, Header, HomeBar, Label, ListRow, RowLine, Screen, Section, SelectField } from "../../ui/components";
import { useMyKit, useStockOptions } from "../../ui/stock-fields";
import { colors, type } from "../../ui/theme";

const plain = (n: number) => String(Number(Number(n).toFixed(3)));

export default function OnHand() {
  const { user, timeZone } = useApp();
  const today = todayInZone(timeZone);
  const options = useStockOptions(false);
  const myKit = useMyKit(user.id);
  const [picked, setPicked] = useState<string | null>(null);
  const area = picked ?? myKit ?? "";
  const { data } = useQuery<{ item_id: string; qty: number; next_expiry: string | null; item_name: string | null; item_code: string | null }>(
    `SELECT s.item_id, s.qty, s.next_expiry, i.name AS item_name, i.code AS item_code
       FROM storage_area_stock s LEFT JOIN item i ON i.id = s.item_id
      WHERE s.storage_area_id = ? AND s.qty != 0
      ORDER BY i.name COLLATE NOCASE`,
    [area],
  );
  const areas = [...options.storageAreas]
    .sort((a, b) => Number(b.value === myKit) - Number(a.value === myKit) || a.label.localeCompare(b.label))
    .map((a) => (a.value === myKit ? { ...a, label: `My kit — ${a.label}` } : a));

  return (
    <Screen>
      <Header title="On hand" back />
      <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
        <Label>Storage area</Label>
        <SelectField title="Storage area" value={area} options={areas} onChange={setPicked} />
      </View>
      <CardList
        style={{ flex: 1 }}
        data={area ? data : []}
        ListHeaderComponent={area && data.length > 0 ? <Section>{data.length === 1 ? "1 item" : `${data.length} items`}</Section> : undefined}
        keyExtractor={(r) => r.item_id}
        ListEmptyComponent={<Empty icon="layers-outline">{area ? "Nothing in stock here" : "Choose a storage area"}</Empty>}
        renderItem={({ item: r }) => (
          <ListRow
            title={r.item_name ?? "—"}
            trailing={
              <Text style={{ ...type.fieldTitle, fontWeight: "600", fontVariant: ["tabular-nums"], color: r.qty < 0 ? colors.danger : colors.ink }}>
                {plain(r.qty)}
              </Text>
            }
          >
            {!!r.item_code && <RowLine muted>{r.item_code}</RowLine>}
            {r.next_expiry ? (
              r.next_expiry < today ? (
                <View style={{ marginTop: 6 }}>
                  <Chip tone="danger">Expired {String(r.next_expiry).slice(0, 10)}</Chip>
                </View>
              ) : (
                <RowLine muted>Next expiry {String(r.next_expiry).slice(0, 10)}</RowLine>
              )
            ) : null}
          </ListRow>
        )}
      />
      <HomeBar />
    </Screen>
  );
}
