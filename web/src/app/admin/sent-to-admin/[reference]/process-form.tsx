"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { ReviewDetail } from "@/lib/inspections/types";
import { Modal } from "../../modal";
import {
  dangerButtonClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
  sectionHeadingClass,
} from "../../ui";
import { processReview } from "../actions";

// Approve (with the reading as captured or corrected) or reject a reading
// sent to admin. Approving moves the meter's cumulative value to the
// reading unless a later reading has already been accepted; rejecting
// leaves the meter's value as it is.
export function ProcessForm({ review }: { review: ReviewDetail }) {
  const router = useRouter();
  const [value, setValue] = useState(String(review.current_value));
  const [comment, setComment] = useState("");
  const [confirm, setConfirm] = useState<"approve" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const parsed = value.trim() === "" ? NaN : Number(value);
  const corrected = Number.isFinite(parsed) && parsed !== review.current_value;

  function ask(action: "approve" | "reject") {
    setError(null);
    if (action === "approve" && !Number.isFinite(parsed)) {
      setError("Enter a number.");
      return;
    }
    if (action === "reject" && comment.trim() === "") {
      setError("Say why the reading is rejected.");
      return;
    }
    setConfirm(action);
  }

  function run() {
    const action = confirm;
    setConfirm(null);
    if (!action) return;
    startTransition(async () => {
      const res = await processReview(review.id, action === "approve", action === "approve" ? parsed : null, comment);
      if (res.error) {
        setError(res.error);
        return;
      }
      router.push("/admin/sent-to-admin?tab=pending");
    });
  }

  return (
    <section className="max-w-4xl rounded-card border border-border bg-card px-5 py-4">
      <h2 className={`${sectionHeadingClass} mb-3`}>Process</h2>
      <div className="grid gap-4 sm:grid-cols-[220px_1fr]">
        <label className="flex flex-col gap-1.5">
          <span className={labelClass}>Reading to approve</span>
          <input
            type="number"
            step="any"
            inputMode="decimal"
            className={inputClass}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            aria-invalid={error === "Enter a number." || undefined}
          />
          <span className="text-xs text-muted">
            {corrected ? "The inspection's reading will be corrected to this." : "Change it to correct the reading."}
          </span>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={labelClass}>Comment</span>
          <textarea
            rows={3}
            className={`${inputClass} !h-auto py-2.5`}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="E.g. meter replaced, or why the reading is rejected"
          />
          <span className="text-xs text-muted">Required to reject.</span>
        </label>
      </div>

      {error && <p className="mt-3 border-l-2 border-danger py-1 pl-3 text-[13px] text-danger">{error}</p>}

      <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-border pt-4">
        <button type="button" className={secondaryButtonClass} disabled={isPending} onClick={() => ask("reject")}>
          Reject
        </button>
        <button type="button" className={primaryButtonClass} disabled={isPending} onClick={() => ask("approve")}>
          {isPending ? "Saving…" : "Approve"}
        </button>
      </div>

      <Modal
        open={confirm !== null}
        title={confirm === "approve" ? "Approve this reading?" : "Reject this reading?"}
        onClose={() => setConfirm(null)}
        footer={
          <>
            <button type="button" className={secondaryButtonClass} onClick={() => setConfirm(null)}>
              Cancel
            </button>
            <button
              type="button"
              className={confirm === "approve" ? primaryButtonClass : dangerButtonClass}
              onClick={run}
            >
              {confirm === "approve" ? "Approve" : "Reject"}
            </button>
          </>
        }
      >
        <p className="text-sm text-ink">
          {confirm === "approve" ? (
            <>
              The reading{corrected ? " is corrected to" : " of"}{" "}
              <span className="font-semibold tabular-nums">{Number.isFinite(parsed) ? parsed : ""}</span> is accepted
              and becomes the meter&apos;s cumulative value, unless a later reading has already been accepted.
            </>
          ) : (
            <>
              The reading stays on the inspection, marked rejected. The meter&apos;s cumulative value doesn&apos;t
              change.
            </>
          )}
        </p>
      </Modal>
    </section>
  );
}
