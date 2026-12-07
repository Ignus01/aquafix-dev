"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { discardUploads } from "@/lib/incidents/image-upload";
import type { FieldErrors, FormImage, IncidentTypeOption, LocationOption } from "@/lib/incidents/types";
import { saveIncident } from "../../../admin/incidents/actions";
import { PhotoPicker } from "../../../admin/incidents/photos";
import { ConfirmDialog, Sheet } from "../../components";
import { CameraIcon } from "../../icons";
import { Chip, ErrorLine, FormFooter, mBtnPrimary, mBtnSecondary, mInput, mLabel, mTextarea, SmallDisc } from "../../ui";

// Incident_NewEdit for the phone.
export function IncidentForm({ types, locations }: { types: IncidentTypeOption[]; locations: LocationOption[] }) {
  const router = useRouter();
  const [typeId, setTypeId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [comment, setComment] = useState("");
  const [images, setImages] = useState<FormImage[]>([]);
  const [showPhotos, setShowPhotos] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const selectedType = types.find((t) => t.id === typeId);
  const uploading = images.some((i) => i.uploading);
  const usable = images.filter((i) => !i.error && (i.id || i.upload));

  function save() {
    setError(null);
    const errors: FieldErrors = {};
    if (!typeId) errors.incident_type_id = "Required";
    if (!locationId) errors.location_id = "Required";
    if (!comment.trim()) errors.comment = "Required";
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;
    if (selectedType?.is_image_required && usable.length === 0) {
      setError("Please add images.");
      return;
    }

    startTransition(async () => {
      const res = await saveIncident({
        id: null,
        incident_type_id: typeId,
        location_id: locationId,
        comment,
        images: usable.map((i) => ({ id: null, ...i.upload! })),
      });
      if (res.fieldErrors) setFieldErrors(res.fieldErrors);
      if (res.error) setError(res.error);
      if (res.reference !== undefined) {
        router.push("/m/incidents?saved=Incident saved");
        router.refresh();
      }
    });
  }

  function cancel() {
    void discardUploads(images.filter((i) => i.upload).map((i) => i.upload!));
    router.push("/m/incidents");
  }

  return (
    <div className="m-enter flex-1 px-4 pt-4 pb-[96px]">
      {error && <p role="alert" className="mb-3 rounded-card bg-danger-bg px-3.5 py-2.5 text-[15px] text-danger">{error}</p>}

      <label htmlFor="type" className={mLabel}>
        Incident type
      </label>
      <select id="type" className={mInput} value={typeId} onChange={(e) => setTypeId(e.target.value)}>
        <option value="">Select…</option>
        {types.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
      <ErrorLine>{fieldErrors.incident_type_id}</ErrorLine>
      {selectedType?.disables_location && (
        <p className="mt-1.5 text-[15px] text-warning">While open, this incident marks its location as not operational.</p>
      )}

      <label htmlFor="location" className={`${mLabel} mt-4`}>
        Location
      </label>
      <select id="location" className={mInput} value={locationId} onChange={(e) => setLocationId(e.target.value)}>
        <option value="">Select…</option>
        {locations.map((l) => (
          <option key={l.id} value={l.id}>
            {l.name}
          </option>
        ))}
      </select>
      <ErrorLine>{fieldErrors.location_id}</ErrorLine>

      <label htmlFor="comment" className={`${mLabel} mt-4`}>
        Comment
      </label>
      <textarea
        id="comment"
        rows={4}
        className={mTextarea}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
      />
      <ErrorLine>{fieldErrors.comment}</ErrorLine>

      <button
        type="button"
        onClick={() => setShowPhotos(true)}
        className="mt-4 flex min-h-[60px] w-full items-center gap-3 rounded-card border border-border-strong bg-card px-3 text-left text-ink m-press active:bg-hover"
      >
        <SmallDisc>
          <CameraIcon />
        </SmallDisc>
        <span className="flex-1 text-field font-semibold">Photos</span>
        {selectedType?.is_image_required && usable.length === 0 ? (
          <Chip tone="warning">Required</Chip>
        ) : (
          <Chip tone={usable.length > 0 ? "success" : "neutral"}>{usable.length}</Chip>
        )}
      </button>

      <FormFooter>
        <button type="button" disabled={isPending} onClick={() => setConfirmCancel(true)} className={mBtnSecondary}>
          Cancel
        </button>
        <button type="button" disabled={isPending || uploading} onClick={save} className={mBtnPrimary}>
          {isPending ? "Saving…" : uploading ? "Uploading…" : "Save"}
        </button>
      </FormFooter>

      <ConfirmDialog open={confirmCancel} onProceed={cancel} onCancel={() => setConfirmCancel(false)} />

      {showPhotos && (
        <Sheet
          title="Incident photos"
          onClose={() => setShowPhotos(false)}
          footer={
            <button type="button" className={`${mBtnPrimary} w-full`} onClick={() => setShowPhotos(false)}>
              Save &amp; Close
            </button>
          }
        >
          <div className="p-4">
            <PhotoPicker images={images} onChange={setImages} required={selectedType?.is_image_required} />
          </div>
        </Sheet>
      )}
    </div>
  );
}
