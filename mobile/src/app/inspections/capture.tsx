// Capture form (web/src/app/m/inspections/capture/capture-form.tsx):
//   ?asset=…                  ad hoc
//   ?asset=…&instruction=…    from an instruction
//   ?activity=…               edit one of my own from today
//   ?attention=…              re-open a save the server rejected
// Everything stays in memory until Save; the shared validation runs on the
// phone with the PWA's messages, photo prompts and forced retries.
// Once a Save has failed because a cumulative reading is lower than the
// previous one (on the phone, or on the server: a Needs attention item),
// Send to admin saves it anyway and holds that reading for an admin
// (20261214120000_cumulative_send_to_admin.sql).
import { Ionicons } from "@expo/vector-icons";
import { usePowerSync } from "@powersync/react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { INSPECTION_BUCKET } from "../../config";
import {
  applyRetries,
  attentionCaptureContext,
  type CaptureContext,
  type CaptureInspection,
  type CaptureValue,
  editCaptureContext,
  newCaptureContext,
  saveInspection,
} from "../../commands/inspection";
import type { AttentionMessages, InspectionPayload } from "../../commands/types";
import { nowIso, shortDateTime } from "../../domain/dates";
import { isCumulativeLower, type SaveMessage } from "../../domain/validation";
import { discardFreshPhotos, type FormPhoto } from "../../photos/photos";
import { useApp } from "../../state/app-context";
import {
  Button,
  Card,
  Chip,
  ConfirmDialog,
  ErrorBox,
  ErrorLine,
  FormFooter,
  GradingPill,
  Header,
  Input,
  Label,
  Loading,
  ReadOnly,
  Screen,
  Section,
  SelectField,
  Sheet,
  SmallDisc,
} from "../../ui/components";
import { DateTimeField } from "../../ui/date-field";
import { PhotoSheet } from "../../ui/photo-sheet";
import { FadeIn, PressScale } from "../../ui/motion";
import { colors, radius, type } from "../../ui/theme";

type FieldErrors = Record<string, Partial<Record<NonNullable<SaveMessage["field"]>, string>>>;

function messagesToErrors(messages: SaveMessage[]): { errors: FieldErrors; popups: string[] } {
  const errors: FieldErrors = {};
  for (const m of messages) {
    if (m.kind === "field" && m.field) errors[m.value_id] = { ...errors[m.value_id], [m.field]: m.message };
  }
  return { errors, popups: messages.filter((m) => m.kind === "popup").map((m) => m.message) };
}

export default function Capture() {
  const db = usePowerSync();
  const { user, timeZone, captureBlocked, toast } = useApp();
  const params = useLocalSearchParams<{ asset?: string; instruction?: string; activity?: string; attention?: string }>();
  const [ctx, setCtx] = useState<CaptureContext | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [values, setValues] = useState<CaptureValue[]>([]);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [popups, setPopups] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [photosFor, setPhotosFor] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmAdHoc, setConfirmAdHoc] = useState(false);
  const [saving, setSaving] = useState(false);
  const [attentionActivityId, setAttentionActivityId] = useState<string | undefined>();
  const [alreadyInspected, setAlreadyInspected] = useState(false);
  const [openedAt] = useState(nowIso);
  // Values whose last Save failed for being lower than the previous reading.
  const [lowerIds, setLowerIds] = useState<string[]>([]);
  const [confirmSend, setConfirmSend] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      let result;
      if (params.attention) {
        const row = await db.getOptional<{ payload: string; messages: string }>("SELECT payload, messages FROM needs_attention WHERE id = ?", [
          params.attention,
        ]);
        if (!row) {
          result = { ok: false as const, error: "That item has already been dealt with." };
        } else {
          const payload = JSON.parse(row.payload) as InspectionPayload;
          const messages = JSON.parse(row.messages) as AttentionMessages;
          result = await attentionCaptureContext(db, payload);
          if (result.ok && live) {
            setAttentionActivityId(payload.activity_id);
            let vals = result.context.values;
            if (messages.kind === "rejected") {
              const m = messagesToErrors(messages.messages as SaveMessage[]);
              setFieldErrors(m.errors);
              setPopups(m.popups);
              setLowerIds(lowerValueIds(messages.messages as SaveMessage[]));
              vals = applyRetries(vals, messages.retries);
            } else {
              setError(messages.message);
              setAlreadyInspected(/has already been Inspected/.test(messages.message));
            }
            setCtx(result.context);
            setValues(vals);
            return;
          }
        }
      } else if (params.activity) {
        result = await editCaptureContext(db, params.activity, user.id, timeZone);
      } else if (params.asset) {
        result = await newCaptureContext(db, params.asset, params.instruction ?? null);
      } else {
        result = { ok: false as const, error: "Choose an asset first." };
      }
      if (!live) return;
      if (result.ok) {
        setCtx(result.context);
        setValues(result.context.values);
      } else {
        setLoadError(result.error);
      }
    })();
    return () => {
      live = false;
    };
    // Loaded once per screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const inspections = useMemo(() => new Map((ctx?.inspections ?? []).map((i) => [i.id, i])), [ctx]);

  function update(id: string, patch: Partial<CaptureValue>) {
    setValues((prev) => prev.map((v) => (v.id === id ? { ...v, ...patch } : v)));
  }

  async function save(sendToAdmin = false) {
    if (!ctx) return;
    setConfirmSend(false);
    setError(null);
    // The PWA form's own checks on decimals before the save rules.
    const clientErrors: FieldErrors = {};
    for (const v of values) {
      const insp = inspections.get(v.inspection_id)!;
      if (insp.value_type !== "DECIMAL_VALUE" && insp.value_type !== "CUMULATIVE_VALUE") continue;
      if (v.decimal_value.trim() === "") {
        if (insp.is_required) clientErrors[v.id] = { decimal_value: "Required" };
      } else if (!Number.isFinite(Number(v.decimal_value))) {
        clientErrors[v.id] = { decimal_value: "Enter a number." };
      }
    }
    setFieldErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) return;

    setSaving(true);
    try {
      const res = await saveInspection(db, ctx, values, {
        userId: user.id,
        timeZone,
        attentionId: params.attention ?? null,
        activityId: attentionActivityId,
        sendToAdmin,
      });
      if (res.ok) {
        toast(res.sentToAdmin > 0 ? "Inspection saved and sent to admin" : "Inspection saved");
        router.back();
        return;
      }
      if ("error" in res) {
        setError(res.error);
        return;
      }
      const m = messagesToErrors(res.messages);
      setFieldErrors(m.errors);
      setPopups(m.popups);
      setLowerIds(lowerValueIds(res.messages));
      if (res.retries.length > 0) setValues((prev) => applyRetries(prev, res.retries));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save on the phone.");
    } finally {
      setSaving(false);
    }
  }

  function cancel() {
    setConfirmCancel(false);
    discardFreshPhotos(values.flatMap((v) => v.photos));
    router.back();
  }

  const title = params.attention ? "Fix inspection" : ctx?.activity || params.activity ? "Edit inspection" : "New inspection";

  if (loadError) {
    return (
      <Screen>
        <Header title={title} back />
        <View style={{ padding: 24, alignItems: "center", gap: 16 }}>
          <Text style={{ ...type.field, color: colors.ink, textAlign: "center" }}>{loadError}</Text>
          <Button title="Back" kind="secondary" onPress={() => router.back()} />
        </View>
      </Screen>
    );
  }
  if (!ctx) {
    return (
      <Screen>
        <Header title={title} back />
        <Loading />
      </Screen>
    );
  }

  const photoValue = values.find((v) => v.id === photosFor) ?? null;

  return (
    <Screen>
      <Header title={title} back={() => setConfirmCancel(true)} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          <FadeIn style={{ paddingHorizontal: 16, paddingTop: 16 }}>
            <Card style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14 }}>
              <SmallDisc icon="location-outline" />
              <View style={{ flex: 1 }}>
                <Text style={{ ...type.fieldTitle, fontWeight: "600", color: colors.ink }}>{ctx.asset.name}</Text>
                <Text style={{ ...type.fieldMeta, color: colors.muted }}>
                  {[ctx.asset.location_name, ctx.asset.asset_type_name].filter(Boolean).join(" · ")}
                </Text>
              </View>
            </Card>
            <Label style={{ marginTop: 16 }}>Inspection date</Label>
            <ReadOnly>{shortDateTime(ctx.activity?.inspection_date ?? openedAt, timeZone)}</ReadOnly>
            {ctx.instruction && (
              <Text style={{ marginTop: 8, ...type.fieldMeta, color: colors.muted }}>
                Instruction: {ctx.instruction.name || "(no longer on this phone)"}
              </Text>
            )}
            {captureBlocked && <ErrorBox>This version of the app is too old to save. Update it, then save again.</ErrorBox>}
            <ErrorBox>{error}</ErrorBox>
            {alreadyInspected && ctx.instruction && !ctx.activity && (
              <View style={{ paddingTop: 12 }}>
                <Button title="Save as ad-hoc inspection" kind="strong" onPress={() => setConfirmAdHoc(true)} />
              </View>
            )}
          </FadeIn>

          <Section>Readings</Section>
          <FadeIn style={{ backgroundColor: colors.card, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border }}>
            {values.length === 0 && (
              <Text style={{ paddingHorizontal: 16, paddingVertical: 24, ...type.field, color: colors.muted }}>
                No inspections are allocated to {ctx.asset.asset_type_name}. You can still save this inspection.
              </Text>
            )}
            {values.map((v, idx) => (
              <ValueRow
                key={v.id}
                first={idx === 0}
                value={v}
                inspection={inspections.get(v.inspection_id)!}
                errors={fieldErrors[v.id] ?? {}}
                lower={lowerIds.includes(v.id)}
                timeZone={timeZone}
                disabled={saving}
                onChange={(patch) => update(v.id, patch)}
                onPhotos={() => setPhotosFor(v.id)}
              />
            ))}
          </FadeIn>
        </ScrollView>
      </KeyboardAvoidingView>

      <FormFooter>
        <View style={{ flex: 1, gap: 12 }}>
          {lowerIds.length > 0 && (
            <Button
              title="Send to admin"
              kind="strong"
              icon="send-outline"
              disabled={saving || captureBlocked}
              onPress={() => setConfirmSend(true)}
            />
          )}
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
            <Button title="Cancel" kind="secondary" disabled={saving} onPress={() => setConfirmCancel(true)} />
            <Button title={saving ? "Saving…" : "Save"} disabled={saving || captureBlocked} onPress={() => save()} />
          </View>
        </View>
      </FormFooter>

      <ConfirmDialog open={confirmCancel} onProceed={cancel} onCancel={() => setConfirmCancel(false)} />
      <ConfirmDialog
        open={confirmSend}
        title="Send to admin?"
        message={
          lowerIds.length > 1
            ? "The inspection is saved now and the readings lower than the previous ones go to an admin to approve. Until then the meters keep their previous readings."
            : "The inspection is saved now and the reading lower than the previous one goes to an admin to approve. Until then the meter keeps its previous reading."
        }
        proceedLabel="Send to admin"
        onProceed={() => save(true)}
        onCancel={() => setConfirmSend(false)}
      />
      <ConfirmDialog
        open={confirmAdHoc}
        message={`${ctx.asset.name} was already inspected for this instruction. Save this as an ad-hoc inspection instead?`}
        onProceed={() => {
          setConfirmAdHoc(false);
          setCtx({ ...ctx, instruction: null });
          setAlreadyInspected(false);
          setError(null);
        }}
        onCancel={() => setConfirmAdHoc(false)}
      />

      {photoValue && (
        <PhotoSheet
          open
          title={inspections.get(photoValue.inspection_id)!.name}
          photos={photoValue.photos}
          userId={user.id}
          bucket={INSPECTION_BUCKET}
          required={inspections.get(photoValue.inspection_id)!.nr_of_images_required}
          onClose={() => setPhotosFor(null)}
          onChange={(fn: (prev: FormPhoto[]) => FormPhoto[]) =>
            setValues((prev) => prev.map((v) => (v.id === photoValue.id ? { ...v, photos: fn(v.photos) } : v)))
          }
        />
      )}

      <Sheet
        open={popups.length > 0}
        title="Please check"
        onClose={() => setPopups([])}
        footer={<Button title="OK" onPress={() => setPopups([])} style={{ flex: 1 }} />}
      >
        <View style={{ padding: 16, gap: 12 }}>
          {popups.map((p, i) => (
            <Text
              key={i}
              style={{
                borderLeftWidth: 4,
                borderLeftColor: colors.warning,
                borderRadius: radius.card,
                backgroundColor: colors.warningBg,
                paddingVertical: 10,
                paddingLeft: 14,
                paddingRight: 12,
                ...type.field,
                color: colors.ink,
              }}
            >
              {p}
            </Text>
          ))}
        </View>
      </Sheet>
    </Screen>
  );
}

// The values a Save failed for being lower than the previous reading (A5).
function lowerValueIds(messages: SaveMessage[]): string[] {
  return [...new Set(messages.filter(isCumulativeLower).map((m) => m.value_id))];
}

// A reading sent to admin, on one of today's inspections opened again.
const REVIEW_NOTES: Record<string, ["warning" | "success" | "danger", string]> = {
  pending: ["warning", "Sent to admin"],
  approved: ["success", "Approved by admin"],
  rejected: ["danger", "Rejected by admin"],
};

function ValueRow({
  first,
  value,
  inspection,
  errors,
  lower,
  timeZone,
  disabled,
  onChange,
  onPhotos,
}: {
  first: boolean;
  value: CaptureValue;
  inspection: CaptureInspection;
  errors: FieldErrors[string];
  // The last Save failed because this reading is lower than the previous one.
  lower: boolean;
  timeZone: string;
  disabled: boolean;
  onChange: (patch: Partial<CaptureValue>) => void;
  onPhotos: () => void;
}) {
  const [showInfo, setShowInfo] = useState(false);
  const superseded = !value.is_current;
  const photoCount = value.photos.length;
  const options = inspection.options.filter((o) => o.active || o.id === value.drop_down_option_id);
  const chosen = inspection.options.find((o) => o.id === value.drop_down_option_id);
  const needsPhotos = photoCount < inspection.nr_of_images_required;
  const invalid = Object.keys(errors).length > 0;

  return (
    <View
      style={{
        borderTopWidth: first ? 0 : 1,
        borderTopColor: colors.divider,
        paddingHorizontal: 16,
        paddingVertical: 14,
        backgroundColor: superseded ? colors.sunken : colors.card,
        opacity: superseded ? 0.8 : 1,
        flexDirection: "row",
        gap: 12,
        alignItems: "flex-end",
      }}
    >
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 4 }}>
          <Text style={{ flex: 1, paddingTop: 12, ...type.lead, fontWeight: "600", color: colors.ink }}>
            {inspection.name}
            {inspection.is_required ? <Text style={{ color: colors.danger }}> *</Text> : null}
          </Text>
          <PressScale
            onPress={() => setShowInfo((s) => !s)}
            accessibilityRole="button"
            accessibilityLabel={`About ${inspection.name}`}
            style={{ width: 48, height: 48, marginRight: -8, borderRadius: radius.card, alignItems: "center", justifyContent: "center" }}
            pressedStyle={{ backgroundColor: colors.hover }}
          >
            <Ionicons name="information-circle-outline" size={22} color={colors.muted} />
          </PressScale>
        </View>
        {showInfo && <Text style={{ marginBottom: 4, ...type.fieldMeta, color: colors.muted }}>{inspection.description || "NA"}</Text>}
        {superseded && <Text style={{ marginBottom: 4, ...type.caption, fontWeight: "600", color: colors.warning }}>Earlier attempt — kept for the record.</Text>}

        <View style={{ marginTop: 4 }}>
          {inspection.value_type === "TEXT" && (
            <Input value={value.text_value} editable={!disabled} invalid={invalid} accessibilityLabel={inspection.name} onChangeText={(t) => onChange({ text_value: t })} />
          )}
          {(inspection.value_type === "DECIMAL_VALUE" || inspection.value_type === "CUMULATIVE_VALUE") && (
            <Input
              value={value.decimal_value}
              keyboardType="decimal-pad"
              selectTextOnFocus
              accessibilityLabel={inspection.name}
              editable={!disabled && !superseded}
              invalid={invalid}
              style={{ fontVariant: ["tabular-nums"] }}
              onChangeText={(t) => onChange({ decimal_value: t.replace(",", ".") })}
            />
          )}
          {inspection.value_type === "DATETIME" && (
            <DateTimeField value={value.date_value} timeZone={timeZone} disabled={disabled} invalid={invalid} onChange={(d) => onChange({ date_value: d })} />
          )}
          {inspection.value_type === "DROP_DOWN" && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View style={{ flex: 1 }}>
                <SelectField
                  title={inspection.name}
                  value={value.drop_down_option_id}
                  options={options.map((o) => ({ value: o.id, label: o.name }))}
                  disabled={disabled}
                  invalid={invalid}
                  onChange={(id) => onChange({ drop_down_option_id: id })}
                />
              </View>
              {chosen?.grading && <GradingPill name={chosen.grading.name} hex={chosen.grading.hex} />}
            </View>
          )}
          {Object.values(errors).map((m, i) => (
            <ErrorLine key={i}>{m}</ErrorLine>
          ))}
          {lower && (
            <Text style={{ marginTop: 6, ...type.fieldMeta, color: colors.muted }}>
              Check the reading. If it is right (a new or reset meter), tap Send to admin.
            </Text>
          )}
          {value.review_status && value.is_current && REVIEW_NOTES[value.review_status] && (
            <View style={{ marginTop: 8, flexDirection: "row" }}>
              <Chip tone={REVIEW_NOTES[value.review_status][0]}>{REVIEW_NOTES[value.review_status][1]}</Chip>
            </View>
          )}
        </View>
      </View>

      <PressScale
        onPress={onPhotos}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`Photos for ${inspection.name}: ${photoCount} of ${inspection.nr_of_images_required}`}
        style={[
          {
            height: 54,
            minWidth: 76,
            paddingHorizontal: 10,
            borderRadius: radius.card,
            borderWidth: 1,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            opacity: disabled ? 0.6 : 1,
          },
          !needsPhotos && photoCount > 0
            ? { borderColor: "transparent", backgroundColor: colors.successBg }
            : { borderStyle: "dashed", borderColor: colors.borderStrong, backgroundColor: colors.card },
        ]}
        pressedStyle={{ backgroundColor: colors.hover }}
      >
        <Ionicons name="camera-outline" size={20} color={!needsPhotos && photoCount > 0 ? colors.success : colors.primary} />
        <Text style={{ fontSize: 15, fontWeight: "600", fontVariant: ["tabular-nums"], color: !needsPhotos && photoCount > 0 ? colors.success : colors.primary }}>
          {photoCount}/{inspection.nr_of_images_required}
        </Text>
      </PressScale>
    </View>
  );
}
