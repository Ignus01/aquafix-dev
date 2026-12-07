"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SearchIcon, XIcon } from "./icons";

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
    <div className="mx-4 mt-3 mb-3 flex h-[50px] overflow-hidden rounded-field border border-border-strong bg-card focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/20">
      <div className="flex w-[48px] shrink-0 items-center justify-center text-muted">
        <SearchIcon className="h-5 w-5" />
      </div>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent pr-3.5 text-field outline-none placeholder:text-faint"
      />
    </div>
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
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-overlay px-4 pt-[22vh]" role="dialog" aria-modal="true">
      <div className="w-full max-w-[440px] rounded-sheet bg-card text-ink shadow-dialog">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="text-[20px] font-bold">{title}</h2>
          <button type="button" onClick={onCancel} aria-label="Close" className="-mr-3 flex h-11 w-11 items-center justify-center rounded-full text-muted active:bg-hover">
            <XIcon className="h-5 w-5" />
          </button>
        </div>
        <p className="px-5 py-5 text-[19px]">{message}</p>
        <div className="flex gap-3 px-5 pb-5">
          <button type="button" onClick={onProceed} className="h-[50px] min-w-[110px] rounded-field bg-primary px-6 text-[17px] font-semibold text-on-primary transition active:scale-[0.97]">
            Proceed
          </button>
          <button type="button" onClick={onCancel} className="h-[50px] rounded-field border border-border-strong bg-card px-6 text-[17px] font-medium text-ink transition active:scale-[0.97]">
            Cancel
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
    <div className="fixed inset-0 z-40 mx-auto flex max-w-[480px] flex-col bg-page" role="dialog" aria-modal="true">
      <div className="flex min-h-[56px] shrink-0 items-center justify-center border-b border-border bg-card px-3 pt-[env(safe-area-inset-top)] text-lead font-semibold text-ink">
        {title}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      <div className="flex shrink-0 gap-3 border-t border-border bg-card px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        {footer ?? (
          <button type="button" onClick={onClose} className="h-[50px] w-full rounded-field border border-border-strong bg-card text-field font-medium">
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
    <div role="status" className="fixed inset-x-0 top-0 z-50 mx-auto max-w-[480px] bg-warning-solid px-4 py-2 text-center text-[15px] font-medium text-white">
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
    <div role="status" className="fixed inset-x-4 bottom-[150px] z-50 mx-auto flex max-w-[440px] items-center gap-2.5 rounded-field bg-ink px-4 py-3 text-field font-medium text-page shadow-dialog">
      <span aria-hidden="true" className="flex h-6 w-6 items-center justify-center rounded-full bg-success-solid text-[14px] text-white">✓</span>
      {message}
    </div>
  );
}
