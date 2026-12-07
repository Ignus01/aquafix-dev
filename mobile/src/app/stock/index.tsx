// Stock home (web/src/app/m/stock/page.tsx): a "Do" list of what this
// role can do, each row a soft icon disc, a label and a hint.
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import type { ComponentProps } from "react";
import { ScrollView } from "react-native";
import { canDoc, canReceive, type StockKind } from "../../domain/permissions";
import { useApp } from "../../state/app-context";
import { Empty, Header, HomeBar, ListGroup, ListRow, RowLine, Screen, Section, SmallDisc } from "../../ui/components";

type Item = { key: string; label: string; hint: string; icon: ComponentProps<typeof Ionicons>["name"]; go: () => void };

const DOCS: { kind: StockKind; label: string; hint: string; icon: Item["icon"] }[] = [
  { kind: "loads", label: "Intakes", hint: "Receive a delivery", icon: "document-attach-outline" },
  { kind: "transfers", label: "Transfers", hint: "Between kits and stores", icon: "bus-outline" },
  { kind: "work-orders", label: "Stock usage", hint: "Stock used on a site", icon: "list-outline" },
  { kind: "stock-takes", label: "Stock take", hint: "Count a kit or store", icon: "calculator-outline" },
];

export default function StockHome() {
  const { roles } = useApp();
  const items: Item[] = [];
  // MWTS spec R3: purchase orders to collect.
  if (canReceive(roles)) {
    items.push({ key: "collect", label: "Collect", hint: "Purchase orders to collect", icon: "cube-outline", go: () => router.push("/stock/collect") });
  }
  items.push({ key: "on-hand", label: "On hand", hint: "What is in a kit or store", icon: "layers-outline", go: () => router.push("/stock/on-hand") });
  for (const d of DOCS) {
    if (!canDoc(roles, d.kind, "read")) continue;
    items.push({ key: d.kind, label: d.label, hint: d.hint, icon: d.icon, go: () => router.push({ pathname: "/stock/[kind]", params: { kind: d.kind } }) });
  }
  const docs = DOCS.some((d) => canDoc(roles, d.kind, "read"));

  return (
    <Screen>
      <Header title="Stock" />
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <Section>Do</Section>
        <ListGroup>
          {items.map((t) => (
            <ListRow key={t.key} onPress={t.go} leading={<SmallDisc icon={t.icon} />} title={t.label} chevron>
              <RowLine muted>{t.hint}</RowLine>
            </ListRow>
          ))}
        </ListGroup>
        {!docs && !canReceive(roles) && <Empty icon="cube-outline">No stock documents available for your role.</Empty>}
      </ScrollView>
      <HomeBar />
    </Screen>
  );
}
