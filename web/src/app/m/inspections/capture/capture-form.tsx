"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { discardUploads } from "@/lib/incidents/image-upload";
import type { FormImage, NewImage } from "@/lib/incidents/types";
import { isoToZonedInput, zonedInputToIso } from "@/lib/inspections/dates";
import {
  isCumulativeLower,
  type CaptureContext,
  type CaptureInspection,
  type CaptureValue,
  type SaveActivityValue,
  type SaveMessage,
} from "@/lib/inspections/types";
import { saveActivity } from "../../../admin/inspections/actions";
import { PhotoPicker } from "../../../admin/incidents/photos";
import { ConfirmDialog, Sheet } from "../../components";
import { shortDateTime } from "../../format";
import { CameraIcon, InfoIcon, PinIcon } from "../../icons";
import {
  Card,
  Chip,
  ErrorLine,
  FormFooter,
  GradePill,
  mBtnPrimary,
  mBtnSecondary,
  mBtnStrong,
  mInput,
  mLabel,
  Overline,
  SmallDisc,
} from "../../ui";

const BUCKET = "inspection-images";

type FieldErrors = Record<string, Partial<Record<NonNullable<SaveMessage["field"]>, string>>>;

// Inspection_NewEdit for the phone. Everything stays in memory until Save;
// save_inspection_activity validates it and either saves it all or returns
// messages and Feedback retries (same flow as the desktop capture form).
// Once a Save has failed because a cumulative reading is lower than the
// previous one, Send to admin saves it anyway and holds that reading for an
// admin (Work → Sent to admin).
export function CaptureForm({
  context,
  timeZone,
  openedAt,
}: {
  context: CaptureContext;
  timeZone: string;
  openedAt: string;
}) {
  const router = useRouter();
  const inspections = new Map(context.inspections.map((i) => [i.id, i]));
  const [values, setValues] = useState<CaptureValue[]>(context.values);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [popups, setPopups] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [photosFor, setPhotosFor] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  // Values whose last Save failed for being lower than the previous reading.
  const [lowerIds, setLowerIds] = useState<string[]>([]);
  const [confirmSend, setConfirmSend] = useState(false);
  const [isPending, startTransition] = useTransition();

  const backHref = context.instruction ? `/m/instructions/${context.instruction.legacy_uid}` : "/m/inspections";
  const uploading = values.some((v) => v.images.some((i) => i.uploading));

  function update(id: string, patch: Partial<CaptureValue>) {
    setValues((prev) => prev.map((v) => (v.id === id ? { ...v, ...patch } : v)));
  }

  function newUploads(list: CaptureValue[]): NewImage[] {
    return list.flatMap((v) => v.images.filter((i) => !i.id && i.upload).map((i) => i.upload!));
  }

  function save(sendToAdmin = false) {
    setError(null);
    setConfirmSend(false);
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

    const payload: SaveActivityValue[] = values.map((v) => ({
      id: v.id,
      inspection_id: v.inspection_id,
      is_current: v.is_current,
      text_value: v.text_value,
      decimal_value: v.decimal_value.trim() === "" ? 0 : Number(v.decimal_value),
      date_value: v.date_value || null,
      drop_down_option_id: v.drop_down_option_id || null,
      images: v.images
        .filter((i) => !i.error && (i.id || i.upload))
        .map((i) => (i.id ? { id: i.id } : { ...i.upload! })),
    }));

    startTransition(async () => {
      const res = await saveActivity({
        id: context.activity?.id ?? null,
        asset_id: context.asset.id,
        instruction_id: context.instruction?.id ?? null,
        values: payload,
        send_to_admin: sendToAdmin,
      });
      if (res.ok) {
        const saved = res.sent_to_admin > 0 ? "Inspection saved and sent to admin" : "Inspection saved";
        router.push(`${backHref}?saved=${encodeURIComponent(saved)}`);
        router.refresh();
        return;
      }
      if ("error" in res) {
        setError(res.error);
        return;
      }

      const errors: FieldErrors = {};
      for (const m of res.messages) {
        if (m.kind === "field" && m.field) errors[m.value_id] = { ...errors[m.value_id], [m.field]: m.message };
      }
      setFieldErrors(errors);
      setPopups(res.messages.filter((m) => m.kind === "popup").map((m) => m.message));
      setLowerIds(res.messages.filter(isCumulativeLower).map((m) => m.value_id));

      if (res.retries.length > 0) {
        setValues((prev) => {
          let next = [...prev];
          for (const r of res.retries) {
            next = next.flatMap((v) =>
              v.id === r.superseded_id
                ? [
                    { ...v, is_current: false },
                    {
                      id: r.new_id,
                      inspection_id: r.inspection_id,
                      is_current: true,
                      text_value: "",
                      decimal_value: "0",
                      date_value: "",
                      drop_down_option_id: "",
                      images: [],
                    },
                  ]
                : [v],
            );
          }
          return next;
        });
      }
    });
  }

  function cancel() {
    void discardUploads(newUploads(values), BUCKET);
    router.push(backHref);
  }

  const photoValue = values.find((v) => v.id === photosFor) ?? null;
  const canSendToAdmin = lowerIds.length > 0;

  return (
    <div className={`m-enter flex-1 ${canSendToAdmin ? "pb-[160px]" : "pb-[96px]"}`}>
      <div className="px-4 pt-4">
        <Card className="flex items-center gap-3 p-3.5">
          <SmallDisc>
            <PinIcon />
          </SmallDisc>
          <div className="min-w-0">
            <div className="text-field-title font-semibold break-words">{context.asset.name}</div>
            <div className="text-[15px] leading-5 text-muted">
              {context.asset.location.name} · {context.asset.asset_type.name}
            </div>
          </div>
        </Card>

        <label htmlFor="inspection-date" className={`${mLabel} mt-4`}>
          Inspection date
        </label>
        <input
          id="inspection-date"
          className={mInput}
          readOnly
          value={shortDateTime(context.activity?.inspection_date ?? openedAt, timeZone)}
        />
        {context.instruction && <p className="mt-2 text-[15px] text-muted">Instruction: {context.instruction.name}</p>}

        {error && (
          <p role="alert" className="mt-3 rounded-card bg-danger-bg px-3.5 py-2.5 text-[15px] text-danger">
            {error}
          </p>
        )}
      </div>

      <Overline>Readings</Overline>
      <div className="divide-y divide-divider border-y border-border bg-card">
        {values.length === 0 && (
          <p className="px-4 py-6 text-field text-muted">
            No inspections are allocated to {context.asset.asset_type.name}. You can still save this inspection.
          </p>
        )}
        {values.map((v) => (
          <ValueRow
            key={v.id}
            value={v}
            inspection={inspections.get(v.inspection_id)!}
            errors={fieldErrors[v.id] ?? {}}
            lower={lowerIds.includes(v.id)}
            timeZone={timeZone}
            disabled={isPending}
            onChange={(patch) => update(v.id, patch)}
            onPhotos={() => setPhotosFor(v.id)}
          />
        ))}
      </div>

      <FormFooter>
        <div className="flex w-full flex-col gap-3">
          {canSendToAdmin && (
            <button
              type="button"
              className={`${mBtnStrong} w-full`}
              disabled={isPending || uploading}
              onClick={() => setConfirmSend(true)}
            >
              Send to admin
            </button>
          )}
          <div className="flex items-center justify-between gap-3">
            <button type="button" className={mBtnSecondary} disabled={isPending} onClick={() => setConfirmCancel(true)}>
              Cancel
            </button>
            <button type="button" className={mBtnPrimary} disabled={isPending || uploading} onClick={() => save()}>
              {isPending ? "Saving…" : uploading ? "Uploading…" : "Save"}
            </button>
          </div>
        </div>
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
        onProceed={() => save(true)}
        onCancel={() => setConfirmSend(false)}
      />

      {photoValue && (
        <Sheet
          title={inspections.get(photoValue.inspection_id)!.name}
          onClose={() => setPhotosFor(null)}
          footer={
            <button type="button" className={`${mBtnPrimary} w-full`} onClick={() => setPhotosFor(null)}>
              Save &amp; Close
            </button>
          }
        >
          <div className="p-4">
            <PhotoPicker
              bucket={BUCKET}
              images={photoValue.images}
              onChange={(fn) =>
                setValues((prev) => prev.map((v) => (v.id === photoValue.id ? { ...v, images: fn(v.images) } : v)))
              }
            />
            {photoValue.images.length === 0 && <p className="mt-3 text-[15px] text-muted">No photos taken</p>}
          </div>
        </Sheet>
      )}

      {popups.length > 0 && (
        <Sheet
          title="Please check"
          onClose={() => setPopups([])}
          footer={
            <button type="button" className={`${mBtnPrimary} w-full`} onClick={() => setPopups([])}>
              OK
            </button>
          }
        >
          <ul className="flex flex-col gap-3 p-4">
            {popups.map((p, i) => (
              <li key={i} className="rounded-card border-l-4 border-warning bg-warning-bg py-2.5 pr-3 pl-3.5 text-field whitespace-pre-line text-ink">
                {p}
              </li>
            ))}
          </ul>
        </Sheet>
      )}
    </div>
  );
}

function ValueRow({
  value,
  inspection,
  errors,
  lower,
  timeZone,
  disabled,
  onChange,
  onPhotos,
}: {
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
  const photoCount = value.images.filter((i: FormImage) => !i.error).length;
  const superseded = !value.is_current;
  const inputId = `value-${value.id}`;
  const options = inspection.options.filter((o) => o.active || o.id === value.drop_down_option_id);
  const chosen = inspection.options.find((o) => o.id === value.drop_down_option_id);
  const needsPhotos = photoCount < inspection.nr_of_images_required;

  return (
    <section className={`px-4 py-3.5 ${superseded ? "bg-sunken opacity-80" : ""}`}>
      <div className="grid grid-cols-[1fr_auto] items-end gap-3">
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-1">
            <label htmlFor={inputId} className="pt-3 text-lead font-semibold">
              {inspection.name}
              {inspection.is_required && (
                <span className="text-danger" aria-label="required">
                  {" "}
                  *
                </span>
              )}
            </label>
            <button
              type="button"
              onClick={() => setShowInfo((s) => !s)}
              aria-label={`About ${inspection.name}`}
              aria-expanded={showInfo}
              className="-mr-2 flex h-12 w-12 shrink-0 items-center justify-center rounded-card text-muted m-press active:bg-hover"
            >
              <InfoIcon className="h-5 w-5" />
            </button>
          </div>
          {showInfo && <p className="mb-1 text-[15px] text-muted">{inspection.description || "NA"}</p>}
          {superseded && <p className="mb-1 text-caption font-semibold text-warning">Earlier attempt — kept for the record.</p>}

          <div className="mt-1">
            {inspection.value_type === "TEXT" && (
              <input
                id={inputId}
                className={mInput}
                value={value.text_value}
                disabled={disabled}
                onChange={(e) => onChange({ text_value: e.target.value })}
              />
            )}
            {(inspection.value_type === "DECIMAL_VALUE" || inspection.value_type === "CUMULATIVE_VALUE") && (
              <input
                id={inputId}
                type="text"
                inputMode="decimal"
                className={mInput}
                value={value.decimal_value}
                readOnly={superseded}
                disabled={disabled || superseded}
                onFocus={(e) => e.target.select()}
                onChange={(e) => onChange({ decimal_value: e.target.value.replace(",", ".") })}
              />
            )}
            {inspection.value_type === "DATETIME" && (
              <input
                id={inputId}
                type="datetime-local"
                className={mInput}
                value={isoToZonedInput(value.date_value, timeZone)}
                disabled={disabled}
                onChange={(e) => onChange({ date_value: zonedInputToIso(e.target.value, timeZone) })}
              />
            )}
            {inspection.value_type === "DROP_DOWN" && (
              <div className="flex items-center gap-2">
                <select
                  id={inputId}
                  className={mInput}
                  value={value.drop_down_option_id}
                  disabled={disabled}
                  onChange={(e) => onChange({ drop_down_option_id: e.target.value })}
                >
                  <option value="">Select…</option>
                  {options.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
                {chosen?.grading && <GradePill name={chosen.grading.name} colour={chosen.grading.hex_colour} />}
              </div>
            )}
            {Object.values(errors).map((message, i) => (
              <ErrorLine key={i}>{message}</ErrorLine>
            ))}
            {lower && (
              <p className="mt-1.5 text-[15px] text-muted">
                Check the reading. If it is right (a new or reset meter), tap Send to admin.
              </p>
            )}
            {value.review_status && value.is_current && <ReviewNote status={value.review_status} />}
          </div>
        </div>

        <button
          type="button"
          onClick={onPhotos}
          disabled={disabled}
          aria-label={`Photos for ${inspection.name}: ${photoCount} of ${inspection.nr_of_images_required}`}
          className={`flex h-[54px] min-w-[76px] items-center justify-center gap-1.5 rounded-card border px-2.5 text-[15px] font-semibold tabular-nums m-press disabled:opacity-60 ${
            !needsPhotos && photoCount > 0
              ? "border-transparent bg-success-bg text-success"
              : "border-dashed border-border-strong bg-card text-primary active:bg-hover"
          }`}
        >
          <CameraIcon className="h-5 w-5" />
          {photoCount}/{inspection.nr_of_images_required}
        </button>
      </div>
    </section>
  );
}

// A reading sent to admin, on one of today's inspections opened again.
function ReviewNote({ status }: { status: NonNullable<CaptureValue["review_status"]> }) {
  const [tone, label] = {
    pending: ["warning", "Sent to admin"],
    approved: ["success", "Approved by admin"],
    rejected: ["danger", "Rejected by admin"],
  }[status] as ["warning" | "success" | "danger", string];
  return (
    <div className="mt-2">
      <Chip tone={tone}>{label}</Chip>
    </div>
  );
}
