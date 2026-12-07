"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SearchIcon, XIcon } from "./icons";
import { mBtnPrimary, mBtnSecondary } from "./ui";

export function SearchBox({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <label className="mx-4 mt-3 flex h-[54px] items-center gap-2.5 rounded-card border border-border-strong bg-card px-3.5 text-muted m-fade focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/20">
      <SearchIcon className="h-5 w-5 shrink-0" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="min-w-0 flex-1 bg-transparent text-field text-ink outline-none placeholder:text-faint"
      />
    </label>
  );
}

// "Are you sure?" with Proceed / Cancel — the PWA's Confirmation dialog.
export function ConfirmDialog({
  open,
  title = "Confirmation",
  message = "Are you sure?",
  onProceed,
  onCancel,
}: {
  open: boolean;
  title?: string;
  message?: string;
  onProceed: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-overlay px-4 pb-[max(16px,env(safe-area-inset-bottom))] sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="m-confirm-title"
    >
      <div className="m-enter w-full max-w-[440px] rounded-sheet bg-card text-ink shadow-dialog">
        <div className="flex items-center justify-between px-5 pt-4">
          <h2 id="m-confirm-title" className="text-field-title font-semibold">
            {title}
          </h2>
          <button type="button" onClick={onCancel} aria-label="Close" className="-mr-2 flex h-12 w-12 items-center justify-center rounded-card text-muted m-press active:bg-hover">
            <XIcon className="h-5 w-5" />
          </button>
        </div>
        <p className="px-5 pt-1 pb-5 text-field text-muted">{message}</p>
        <div className="flex gap-3 px-5 pb-5">
          <button type="button" onClick={onCancel} className={`${mBtnSecondary} flex-1`}>
            Cancel
          </button>
          <button type="button" onClick={onProceed} className={`${mBtnPrimary} flex-1`}>
            Proceed
          </button>
        </div>
      </div>
    </div>
  );
}

// A full-screen sheet over the page (photos, pick lists).
export function Sheet({
  title,
  onClose,
  footer,
  children,
}: {
  title: string;
  onClose: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-40 mx-auto flex max-w-[480px] flex-col bg-page" role="dialog" aria-modal="true" aria-label={title}>
      <div className="shrink-0 bg-chrome pt-[env(safe-area-inset-top)] text-chrome-ink shadow-popover">
        <div className="flex h-14 items-center px-1">
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-12 w-12 items-center justify-center rounded-card m-press active:bg-chrome-active">
            <XIcon className="h-5 w-5" />
          </button>
          <h2 className="min-w-0 flex-1 truncate text-center text-field-title font-semibold">{title}</h2>
          <span className="w-12" />
        </div>
      </div>
      <div className="m-enter min-h-0 flex-1 overflow-y-auto">{children}</div>
      <div className="flex shrink-0 gap-3 border-t border-border bg-card px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-popover">
        {footer ?? (
          <button type="button" onClick={onClose} className={`${mBtnSecondary} w-full`}>
            Close
          </button>
        )}
      </div>
    </div>
  );
}

// Registers the service worker for the field app (scope /m/).
export function ServiceWorker() {
  const done = useRef(false);
  useEffect(() => {
    if (done.current || !("serviceWorker" in navigator)) return;
    done.current = true;
    navigator.serviceWorker.register("/sw.js", { scope: "/m/" }).catch(() => {});
  }, []);
  return null;
}

// Banner shown while the phone has no connection (saves need one).
export function OfflineBanner() {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  if (!offline) return null;
  return (
    <div role="status" className="fixed inset-x-0 top-0 z-50 mx-auto max-w-[480px] bg-warning-solid px-4 pt-[max(8px,env(safe-area-inset-top))] pb-2 text-center text-[15px] font-semibold text-white">
      You&apos;re offline. Changes can&apos;t be saved until you reconnect.
    </div>
  );
}

// A short confirmation after a save: screens navigate to `?saved=<message>`
// and this shows it for a few seconds, then removes it from the address.
export function SavedToast() {
  const params = useSearchParams();
  const saved = params.get("saved");
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    if (!saved) return;
    setTimeout(() => setMessage(saved), 0);
    const url = new URL(window.location.href);
    url.searchParams.delete("saved");
    window.history.replaceState(window.history.state, "", url.toString());
    // Not cleaned up: removing ?saved= below re-runs this effect, which must not cancel the timers.
    setTimeout(() => setMessage(null), 3200);
  }, [saved]);
  if (!message) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-[calc(100px+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-[440px] items-center gap-2.5 rounded-card bg-chrome px-3.5 py-3 text-field font-medium text-chrome-ink shadow-dialog [animation:m-toast_var(--ds-duration-base)_var(--ds-ease)]"
    >
      <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-success-solid text-[14px] text-white">
        ✓
      </span>
      {message}
    </div>
  );
}
