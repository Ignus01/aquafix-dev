"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { discardUploads } from "@/lib/incidents/image-upload";
import { STATUS_LABELS, type FormImage, type IncidentDetail } from "@/lib/incidents/types";
import { addIncidentNote, advanceIncidentStatus } from "../../../admin/incidents/actions";
import { Gallery, PhotoPicker } from "../../../admin/incidents/photos";
import { ConfirmDialog, Sheet } from "../../components";
import { shortDateTime } from "../../format";
import { ErrorLine, Overline, RecordId, StatusPill, mBtnPrimary, mBtnSecondary, mBtnStrong, mTextarea } from "../../ui";

const ADVANCE_LABEL = { new: "Start", in_progress: "Complete" } as const;

export function IncidentDetailView({
  incident,
  timeZone,
  canAdvance,
  canNote,
}: {
  incident: IncidentDetail;
  timeZone: string;
  canAdvance: boolean;
  canNote: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirmComplete, setConfirmComplete] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [body, setBody] = useState("");
  const [noteImages, setNoteImages] = useState<FormImage[]>([]);
  const [noteError, setNoteError] = useState<string | null>(null);

  const advanceLabel = incident.status === "completed" ? null : ADVANCE_LABEL[incident.status];

  function advance() {
    setConfirmComplete(false);
    setError(null);
    startTransition(async () => {
      const res = await advanceIncidentStatus(incident.id, incident.status, incident.reference);
      if (res.error) setError(res.error);
      else router.refresh();
    });
  }

  function saveNote() {
    setNoteError(null);
    if (!body.trim()) {
      setNoteError("Note is required.");
      return;
    }
    startTransition(async () => {
      const uploads = noteImages.filter((i) => !i.error && i.upload).map((i) => i.upload!);
      const res = await addIncidentNote(incident.id, incident.reference, body, uploads);
      if (res.error) {
        setNoteError(res.error);
        return;
      }
      setNoteOpen(false);
      setBody("");
      setNoteImages([]);
      router.refresh();
    });
  }

  function closeNote() {
    void discardUploads(noteImages.filter((i) => i.upload).map((i) => i.upload!));
    setNoteImages([]);
    setBody("");
    setNoteError(null);
    setNoteOpen(false);
  }

  return (
    <div className="flex-1 pb-4">
      <section className="m-enter border-b border-border bg-card px-4 py-4">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-field-title font-semibold">{incident.incident_type.name}</h2>
          <StatusPill status={incident.status} label={STATUS_LABELS[incident.status]} />
        </div>
        <div className="mt-1 flex justify-between gap-3 text-[15px] leading-5 text-muted">
          <span className="truncate font-semibold tracking-[0.03em] uppercase">{incident.location.name}</span>
          <span className="shrink-0">{shortDateTime(incident.incident_date, timeZone)}</span>
        </div>
        <p className="mt-1.5 text-field">
          {incident.created_by_name ?? "—"} · <RecordId>{incident.reference}</RecordId>
        </p>
        <p className="mt-3 text-field whitespace-pre-line">{incident.comment}</p>
        {incident.images.length > 0 && (
          <div className="mt-3">
            <Gallery images={incident.images} canDownload={false} small />
          </div>
        )}
        {error && <ErrorLine>{error}</ErrorLine>}
        <div className="mt-4 flex gap-3">
          {canAdvance && advanceLabel && (
            <button
              type="button"
              disabled={isPending}
              className={mBtnPrimary}
              onClick={() => (incident.status === "in_progress" ? setConfirmComplete(true) : advance())}
            >
              {advanceLabel}
            </button>
          )}
          {canNote && (
            <button type="button" className={mBtnStrong} onClick={() => setNoteOpen(true)}>
              Add note
            </button>
          )}
        </div>
      </section>

      <Overline>Notes ({incident.notes.length})</Overline>
      <ul className="divide-y divide-divider border-y border-border bg-card">
        {incident.notes.length === 0 && <li className="px-4 py-4 text-field text-muted">No notes yet.</li>}
        {incident.notes.map((n) => (
          <li key={n.id} className="px-4 py-3">
            <p className="text-field whitespace-pre-line">{n.body}</p>
            <p className="mt-1 text-caption text-muted">
              {n.created_by_name ?? "—"} · {shortDateTime(n.created_at, timeZone)}
            </p>
            {n.images.length > 0 && (
              <div className="mt-2">
                <Gallery images={n.images} canDownload={false} small />
              </div>
            )}
          </li>
        ))}
      </ul>

      <ConfirmDialog
        open={confirmComplete}
        message={`Mark incident ${incident.reference} as completed?`}
        onProceed={advance}
        onCancel={() => setConfirmComplete(false)}
      />

      {noteOpen && (
        <Sheet
          title="Add note"
          onClose={closeNote}
          footer={
            <div className="flex w-full justify-between gap-3">
              <button type="button" className={mBtnSecondary} onClick={closeNote}>
                Cancel
              </button>
              <button
                type="button"
                className={mBtnPrimary}
                disabled={isPending || noteImages.some((i) => i.uploading)}
                onClick={saveNote}
              >
                {isPending ? "Saving…" : "Save"}
              </button>
            </div>
          }
        >
          <div className="flex flex-col gap-4 p-4">
            <textarea
              rows={4}
              className={mTextarea}
              aria-label="Note"
              placeholder="Note"
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
            <ErrorLine>{noteError}</ErrorLine>
            <PhotoPicker images={noteImages} onChange={setNoteImages} />
          </div>
        </Sheet>
      )}
    </div>
  );
}
