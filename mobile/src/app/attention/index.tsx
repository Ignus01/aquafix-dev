// Needs attention (new): saves the server rejected, oldest first, with the
// server's messages. Open re-opens the original form; Discard deletes the
// item and its photo files after a confirmation.
import { useQuery } from "@powersync/react-native";
import { router } from "expo-router";
import { attentionSummary, type AttentionMessages, COMMAND_LABELS, type CommandName } from "../../commands/types";
import { shortDateTime } from "../../domain/dates";
import { useApp } from "../../state/app-context";
import { CardList, Empty, Header, HomeBar, ListRow, RowLine, Screen, Section, SmallDisc } from "../../ui/components";
import { colors } from "../../ui/theme";

export default function NeedsAttention() {
  const { timeZone } = useApp();
  const { data } = useQuery<{ id: string; command: CommandName; messages: string; failed_at: string }>(
    "SELECT id, command, messages, failed_at FROM needs_attention ORDER BY failed_at",
  );
  return (
    <Screen>
      <Header title="Needs attention" back />
      <CardList
        data={data}
        keyExtractor={(r) => r.id}
        ListHeaderComponent={data.length > 0 ? <Section>Oldest first</Section> : undefined}
        ListEmptyComponent={<Empty icon="checkmark-circle-outline">Nothing needs attention.</Empty>}
        renderItem={({ item }) => {
          const m = JSON.parse(item.messages) as AttentionMessages;
          return (
            <ListRow
              onPress={() => router.push({ pathname: "/attention/[id]", params: { id: item.id } })}
              leading={<SmallDisc icon="alert-circle-outline" tone="warning" />}
              title={COMMAND_LABELS[item.command] ?? item.command}
              time={`Refused ${shortDateTime(item.failed_at, timeZone)}`}
              chevron
            >
              <RowLine color={colors.danger}>{attentionSummary(m)}</RowLine>
            </ListRow>
          );
        }}
      />
      <HomeBar />
    </Screen>
  );
}
