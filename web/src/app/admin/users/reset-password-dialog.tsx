"use client";

import { useState, useTransition } from "react";
import { MIN_PASSWORD_LENGTH } from "@/lib/users/roles";
import { Modal } from "../modal";
import { inputClass, primaryButtonClass, secondaryButtonClass } from "../ui";
import { resetPassword, type ListedUser } from "./actions";

// Sets a new password straight away: the manager tells the person what it is
// (no email is sent, so username-only accounts work too).
export function ResetPasswordDialog({ user, onClose }: { user: ListedUser; onClose: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  const tooShort = password.length < MIN_PASSWORD_LENGTH;

  const submit = () => {
    setError(null);
    startTransition(async () => {
      const result = await resetPassword(user.id, password);
      if (result.error) setError(result.error);
      else setDone(true);
    });
  };

  return (
    <Modal
      open
      title={`Reset password — ${user.username}`}
      onClose={onClose}
      footer={
        done ? (
          <button type="button" onClick={onClose} className={primaryButtonClass}>
            Done
          </button>
        ) : (
          <>
            <button type="button" onClick={onClose} className={secondaryButtonClass}>
              Cancel
            </button>
            <button
              type="submit"
              form="reset-password-form"
              disabled={pending || tooShort}
              className={primaryButtonClass}
            >
              {pending ? "Saving…" : "Set password"}
            </button>
          </>
        )
      }
    >
      {done ? (
        <p className="text-sm text-ink">
          The password for <strong>{user.username}</strong> has been changed. Give them the new password; they can
          sign in with it now.
        </p>
      ) : (
        <form
          id="reset-password-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!tooShort) submit();
          }}
          className="flex flex-col gap-1.5"
        >
          <label htmlFor="new-password" className="text-xs font-medium text-muted">
            New password
          </label>
          <input
            id="new-password"
            type="text"
            autoComplete="off"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={MIN_PASSWORD_LENGTH}
            className={inputClass}
          />
          <p className="text-xs text-muted">At least {MIN_PASSWORD_LENGTH} characters. No email is sent.</p>
          {error && <p className="mt-1 border-l-2 border-danger py-1 pl-3 text-[13px] text-danger">{error}</p>}
        </form>
      )}
    </Modal>
  );
}
