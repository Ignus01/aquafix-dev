// Stock home (web/src/app/m/stock/page.tsx): sub-tiles by role.
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import type { ComponentProps } from "react";
import { Text, View } from "react-native";
import { canDoc, canReceive, type StockKind } from "../../domain/permissions";
import { useApp } from "../../state/app-context";
import { Header, HomeBar, Screen, Tile } from "../../ui/components";
import { colors } from "../../ui/theme";

const TILES: { kind: StockKind; label: string; meta: string; icon: ComponentProps<typeof Ionicons>["name"] }[] = [
  { kind: "loads", label: "Intakes", meta: "Receive a delivery", icon: "document-attach-outline" },
  { kind: "transfers", label: "Transfers", meta: "Move between stores", icon: "bus-outline" },
  { kind: "work-orders", label: "Stock Usage", meta: "Record what was used", icon: "list-outline" },
  { kind: "stock-takes", label: "Stock Take", meta: "Count a store", icon: "calculator-outline" },
];

export default function StockHome() {
  const { roles } = useApp();
  const tiles = TILES.filter((t) => canDoc(roles, t.kind, "read"));
  const collect = canReceive(roles);
  return (
    <Screen>
      <Header title="Stock" large />
      <View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12, padding: 16, alignContent: "flex-start" }}>
        {collect && (
          // MWTS spec R3: purchase orders to collect.
          <Tile key="collect" label="Collect" meta="Orders to pick up" icon="cube-outline" onPress={() => router.push("/stock/collect")} />
        )}
        <Tile key="on-hand" label="On hand" meta="What is in a kit or store" icon="layers-outline" onPress={() => router.push("/stock/on-hand")} />
        {tiles.map((t) => (
          <Tile key={t.kind} label={t.label} meta={t.meta} icon={t.icon} onPress={() => router.push({ pathname: "/stock/[kind]", params: { kind: t.kind } })} />
        ))}
        {tiles.length === 0 && !collect && (
          <Text style={{ width: "100%", paddingVertical: 32, textAlign: "center", fontSize: 18, color: colors.muted }}>
            No stock functions available for your role.
          </Text>
        )}
      </View>
      <HomeBar />
    </Screen>
  );
}
