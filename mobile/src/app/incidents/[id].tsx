// Incident detail (web/src/app/m/incidents/[reference]/incident-detail.tsx):
// type, status, location, comment, photos, notes oldest first. Start /
// Complete and Add Note work offline. ?attention=… re-opens a rejected note.
import { usePowerSync, useQuery } from "@powersync/react-native";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { INCIDENT_BUCKET } from "../../config";
import { addNote, advanceStatus } from "../../commands/incident";
import { photoFileMap } from "../../commands/inspection";
import type { AttentionMessages, NotePayload } from "../../commands/types";
import { shortDateTime } from "../../domain/dates";
import { canAddNote, canAdvanceStatus } from "../../domain/permissions";
import { discardFreshPhotos, type FormPhoto, payloadToFormPhotos } from "../../photos/photos";
import { useApp } from "../../state/app-context";
import { Button, ConfirmDialog, Empty, ErrorLine, Header, HomeBar, Input, Label, RecordId, Screen, Section, Sheet, StatusPill } from "../../ui/components";
import { FadeIn } from "../../ui/motion";
import { FullImage, PhotoSheet, Thumb } from "../../ui/photo-sheet";
import { colors, type } from "../../ui/theme";

type Img = { id: string; incident_id: string | null; incident_note_id: string | null; storage_path: string; thumb_uri: string | null };

const ADVANCE_LABEL: Record<string, string> = { new: "Start", in_progress: "Complete" };

export default function IncidentDetail() {
  const db = usePowerSync();
  const { id, attention } = useLocalSearchParams<{ id: string; attention?: string }>();
  const { user, roles, timeZone, captureBlocked, toast } = useApp();
  const { data: rows } = useQuery<{
    id: string;
    reference: number | null;
    incident_date: string;
    status: string;
    comment: string | null;
    type_name: string | null;
    location_name: string | null;
    created_by_name: string | null;
  }>(
    `SELECT i.id, i.reference, i.incident_date, i.status, i.comment, t.name AS type_name, l.name AS location_name, p.username AS created_by_name
       FROM incident i
       LEFT JOIN incident_type t ON t.id = i.incident_type_id
       LEFT JOIN location l ON l.id = i.location_id
       LEFT JOIN profiles p ON p.id = i.created_by
      WHERE i.id = ?`,
    [id],
  );
  const { data: notes } = useQuery<{ id: string; body: string; created_at: string; created_by_name: string | null }>(
    `SELECT n.id, n.body, n.created_at, p.username AS created_by_name
       FROM incident_note n LEFT JOIN profiles p ON p.id = n.created_by
      WHERE n.incident_id = ? ORDER BY julianday(n.created_at)`,
    [id],
  );
  const { data: images } = useQuery<Img>(
    `SELECT i.id, i.incident_id, i.incident_note_id, i.storage_path, f.thumb_uri
       FROM incident_image i
       LEFT JOIN photo_file f ON f.storage_path = i.storage_path OR f.id = i.id
      WHERE i.incident_id = ? OR i.incident_note_id IN (SELECT id FROM incident_note WHERE incident_id = ?)
      ORDER BY i.created_at`,
    [id, id],
  );

  const [confirmComplete, setConfirmComplete] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteId, setNoteId] = useState<string | undefined>();
  const [body, setBody] = useState("");
  const [notePhotos, setNotePhotos] = useState<FormPhoto[]>([]);
  const [notePhotosOpen, setNotePhotosOpen] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // A rejected note opens the note sheet with what was typed.
  useEffect(() => {
    if (!attention) return;
    void (async () => {
      const row = await db.getOptional<{ payload: string; messages: string }>("SELECT payload, messages FROM needs_attention WHERE id = ?", [attention]);
      if (!row) return;
      const p = JSON.parse(row.payload) as NotePayload;
      const m = JSON.parse(row.messages) as AttentionMessages;
      setBody(p.p_body);
      setNoteId(p.p_note_id);
      setNotePhotos(payloadToFormPhotos(p.p_images, await photoFileMap(db)));
      if (m.kind === "error") setNoteError(m.message);
      setNoteOpen(true);
    })();
  }, [attention, db]);

  const incident = rows[0];
  if (!incident) {
    return (
      <Screen>
        <Header title="Incident" back />
        <Empty>This incident is no longer on this phone.</Empty>
        <HomeBar />
      </Screen>
    );
  }

  const status = incident.status;
  const advanceLabel = status === "completed" ? null : ADVANCE_LABEL[status];

  async function advance() {
    setConfirmComplete(false);
    setError(null);
    setBusy(true);
    try {
      await advanceStatus(db, incident.id, status as "new" | "in_progress");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save on the phone.");
    } finally {
      setBusy(false);
    }
  }

  async function saveNote() {
    setNoteError(null);
    if (!body.trim()) {
      setNoteError("Note is required.");
      return;
    }
    setBusy(true);
    try {
      await addNote(db, incident.id, body, notePhotos, { userId: user.id, noteId, attentionId: attention ?? null });
      setNoteOpen(false);
      setBody("");
      setNotePhotos([]);
      setNoteId(undefined);
      toast("Note saved");
    } catch (e) {
      setNoteError(e instanceof Error ? e.message : "Couldn't save on the phone.");
    } finally {
      setBusy(false);
    }
  }

  function closeNote() {
    discardFreshPhotos(notePhotos);
    setNotePhotos([]);
    setBody("");
    setNoteError(null);
    setNoteOpen(false);
  }

  const gallery = (list: Img[]) =>
    list.length > 0 && (
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
        {list.map((img) => (
          <Thumb key={img.id} photo={{ thumbUri: img.thumb_uri }} size={80} onPress={() => setViewing(img.storage_path)} />
        ))}
      </View>
    );

  return (
    <Screen>
      <Header title={incident.reference ? `Incident ${incident.reference}` : "Incident"} back />
      <ScrollView contentContainerStyle={{ paddingBottom: 16 }}>
        <FadeIn style={{ backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.border, padding: 16 }}>
          <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
            <Text style={{ flex: 1, ...type.fieldTitle, fontWeight: "600", color: colors.ink }} accessibilityRole="header">
              {incident.type_name}
            </Text>
            <StatusPill status={status} />
          </View>
          <View style={{ marginTop: 4, flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
            <Text numberOfLines={1} style={{ flex: 1, ...type.fieldMeta, fontWeight: "600", letterSpacing: 0.45, textTransform: "uppercase", color: colors.muted }}>
              {incident.location_name}
            </Text>
            <Text style={{ ...type.fieldMeta, color: colors.muted }}>{shortDateTime(incident.incident_date, timeZone)}</Text>
          </View>
          <Text style={{ marginTop: 6, ...type.field, color: colors.ink }}>
            {incident.created_by_name ?? "—"}
            {incident.reference !== null ? (
              <>
                {" · "}
                <RecordId>{incident.reference}</RecordId>
              </>
            ) : null}
          </Text>
          {!!incident.comment && <Text style={{ marginTop: 12, ...type.field, color: colors.ink }}>{incident.comment}</Text>}
          {gallery(images.filter((i) => i.incident_id === incident.id))}
          <ErrorLine>{error}</ErrorLine>
          <View style={{ flexDirection: "row", gap: 12, marginTop: 16 }}>
            {canAdvanceStatus(roles, status) && advanceLabel && (
              <Button
                title={advanceLabel}
                disabled={busy || captureBlocked}
                onPress={() => (status === "in_progress" ? setConfirmComplete(true) : advance())}
              />
            )}
            {canAddNote(roles, status) && <Button title="Add note" kind="strong" disabled={captureBlocked} onPress={() => setNoteOpen(true)} />}
          </View>
        </FadeIn>

        <Section>Notes ({notes.length})</Section>
        <FadeIn style={{ backgroundColor: colors.card, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border }}>
          {notes.length === 0 && <Text style={{ padding: 16, ...type.field, color: colors.muted }}>No notes yet.</Text>}
          {notes.map((n, idx) => (
            <View key={n.id} style={[{ paddingHorizontal: 16, paddingVertical: 12 }, idx > 0 && { borderTopWidth: 1, borderTopColor: colors.divider }]}>
              <Text style={{ ...type.field, color: colors.ink }}>{n.body}</Text>
              <Text style={{ marginTop: 4, ...type.caption, color: colors.muted }}>
                {n.created_by_name ?? "—"} · {shortDateTime(n.created_at, timeZone)}
              </Text>
              {gallery(images.filter((i) => i.incident_note_id === n.id))}
            </View>
          ))}
        </FadeIn>
      </ScrollView>
      <HomeBar />

      <ConfirmDialog
        open={confirmComplete}
        message={`Mark incident ${incident.reference ?? ""} as completed?`.replace("  ", " ")}
        onProceed={advance}
        onCancel={() => setConfirmComplete(false)}
      />
      <FullImage bucket={INCIDENT_BUCKET} path={viewing} onClose={() => setViewing(null)} />

      <Sheet
        open={noteOpen}
        title="Add note"
        onClose={closeNote}
        footer={
          <View style={{ flex: 1, flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
            <Button title="Cancel" kind="secondary" onPress={closeNote} />
            <Button title={busy ? "Saving…" : "Save"} disabled={busy || captureBlocked} onPress={saveNote} />
          </View>
        }
      >
        <View style={{ padding: 16, gap: 16 }}>
          <View>
            <Label>Note</Label>
            <Input multiline placeholder="What happened, what was done" value={body} onChangeText={setBody} accessibilityLabel="Note" />
            <ErrorLine>{noteError}</ErrorLine>
          </View>
          <Button title={`Photos (${notePhotos.length})`} icon="camera-outline" kind="secondary" onPress={() => setNotePhotosOpen(true)} />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {notePhotos.map((p) => (
              <Thumb key={p.key} photo={p} size={72} />
            ))}
          </View>
        </View>
        <PhotoSheet
          open={notePhotosOpen}
          title="Note Images"
          photos={notePhotos}
          onChange={setNotePhotos}
          onClose={() => setNotePhotosOpen(false)}
          userId={user.id}
          bucket={INCIDENT_BUCKET}
        />
      </Sheet>
    </Screen>
  );
}
