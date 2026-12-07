// Read-only view of a stock document and its lines
// (web/src/app/m/stock/[kind]/[reference]/page.tsx).
import { useQuery } from "@powersync/react-native";
import { useLocalSearchParams } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import { docNumber, type Field, isStockKind, STOCK_CONFIG, TRANSFER_TYPE_LABELS } from "../../../commands/stock";
import { shortDate, shortDateTime } from "../../../domain/dates";
import { useApp } from "../../../state/app-context";
import { DetailList, Empty, Header, HomeBar, Screen, Section } from "../../../ui/components";
import { FadeIn } from "../../../ui/motion";
import { useStockOptions } from "../../../ui/stock-fields";
import { colors, type } from "../../../ui/theme";

type Rec = Record<string, string | number | null>;

export default function StockDoc() {
  const { kind: raw, id } = useLocalSearchParams<{ kind: string; id: string }>();
  const kind = isStockKind(raw) ? raw : "work-orders";
  const cfg = STOCK_CONFIG[kind];
  const { timeZone } = useApp();
  const options = useStockOptions(false);
  const { data: docs } = useQuery<Rec>(`SELECT * FROM ${cfg.table} WHERE id = ?`, [id]);
  const { data: lines } = useQuery<Rec>(cfg.line ? `SELECT * FROM ${cfg.line.table} WHERE ${cfg.line.fk} = ?` : "SELECT 1 WHERE 0", [id]);
  const doc = docs[0];

  function show(f: Field, raw: unknown): string {
    if (raw === null || raw === undefined || raw === "") return "—";
    if (f.key === "transfer_type") return TRANSFER_TYPE_LABELS[String(raw)] ?? String(raw);
    if (f.type === "select") return options[f.options!].find((o) => o.value === raw)?.label ?? String(raw);
    if (f.type === "date") return shortDate(String(raw), timeZone);
    if (f.type === "datetime") return shortDateTime(String(raw), timeZone);
    if (f.type === "bool") return raw === 1 || raw === true ? "Yes" : "No";
    return String(raw);
  }

  if (!doc) {
    return (
      <Screen>
        <Header title={cfg.label} back />
        <Empty>This document is no longer on this phone.</Empty>
        <HomeBar />
      </Screen>
    );
  }
  const textValues = Object.fromEntries(Object.entries(doc).map(([k, v]) => [k, String(v ?? "")]));
  const extra = kind === "stock-takes" ? [{ key: "adjustment_qty", label: "Adjustment", type: "number" as const }] : [];

  return (
    <Screen>
      <Header title={docNumber(kind, doc.reference as number | null)} back />
      <ScrollView contentContainerStyle={{ paddingTop: 16, paddingBottom: 24 }}>
        <DetailList rows={cfg.header.filter((f) => !f.showWhen || f.showWhen(textValues)).map((f) => [f.label, show(f, doc[f.key])])} />
        {cfg.line && (
          <>
            <Section>{`${cfg.line.plural} (${lines.length})`}</Section>
            <FadeIn style={{ backgroundColor: colors.card, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border }}>
              {lines.length === 0 && <Text style={{ padding: 16, ...type.field, color: colors.muted }}>No lines.</Text>}
              {lines.map((l, idx) => (
                <View
                  key={String(l.id)}
                  style={[{ paddingHorizontal: 16, paddingVertical: 12 }, idx > 0 && { borderTopWidth: 1, borderTopColor: colors.divider }]}
                >
                  {[...cfg.line!.fields, ...extra].map((f) => (
                    <View key={f.key} style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
                      <Text style={{ fontSize: 15, lineHeight: 24, color: colors.muted }}>{f.label}</Text>
                      <Text style={{ ...type.field, color: colors.ink, flexShrink: 1, textAlign: "right" }}>
                        {f.key === "adjustment_qty" && l[f.key] === null ? "after sync" : show(f, l[f.key])}
                      </Text>
                    </View>
                  ))}
                </View>
              ))}
            </FadeIn>
          </>
        )}
      </ScrollView>
      <HomeBar />
    </Screen>
  );
}
