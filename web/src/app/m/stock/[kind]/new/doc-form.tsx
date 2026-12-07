"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { isoToZonedInput, todayInZone, zonedInputToIso } from "@/lib/inspections/dates";
import { DOC_CONFIG, fieldOptions, type DocKind, type Field } from "@/lib/stock-manager/docs";
import type { Options } from "@/lib/stock-manager/docs";
import { saveHeader, saveLine, type OnHand } from "../../../../admin/stock-manager/actions";
import { ConfirmDialog, Sheet } from "../../../components";
import { PlusIcon, XIcon } from "../../../icons";
import { getLastSite, setLastSite } from "../../../last-site";
import { ErrorLine, FormFooter, mBtnPrimary, mBtnSecondary, mInput, mLabel, mTextarea } from "../../../ui";

type Values = Record<string, string>;
type Line = { key: string; values: Values };

// Starting values: today / now for dates, SEND for a transfer, else empty.
function initial(fields: Field[], timeZone: string): Values {
  const v: Values = {};
  for (const f of fields) {
    if (f.type === "date") v[f.key] = todayInZone(timeZone);
    else if (f.type === "datetime") v[f.key] = isoToZonedInput(new Date().toISOString(), timeZone);
    else if (f.type === "bool") v[f.key] = "false";
    // Handing stock over in person is the usual case: both legs at once.
    else v[f.key] = f.key === "transfer_type" ? "BOTH" : "";
  }
  return v;
}

// Datetime-local text -> absolute ISO for the server action.
function toWire(fields: Field[], values: Values, timeZone: string): Values {
  const out: Values = { ...values };
  for (const f of fields) {
    if (f.type === "datetime" && out[f.key]) out[f.key] = zonedInputToIso(out[f.key], timeZone);
  }
  return out;
}

function validate(fields: Field[], values: Values): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const f of fields) {
    if (f.showWhen && !f.showWhen(values)) continue;
    if (f.required && f.type !== "bool" && !values[f.key]?.trim()) errors[f.key] = "Required";
    else if (f.type === "number" && values[f.key]?.trim() && !Number.isFinite(Number(values[f.key]))) {
      errors[f.key] = "Enter a number.";
    }
  }
  return errors;
}

function FieldInput({
  field,
  value,
  values,
  options,
  error,
  onChange,
  idPrefix,
}: {
  field: Field;
  value: string;
  // The whole form, for selects whose choices depend on other fields.
  values: Values;
  options: Options;
  error?: string;
  onChange: (v: string) => void;
  idPrefix: string;
}) {
  const id = `${idPrefix}-${field.key}`;
  return (
    <div className="mt-4 first:mt-0">
      <label htmlFor={id} className={mLabel}>
        {field.label}
      </label>
      {field.type === "textarea" ? (
        <textarea id={id} rows={4} className={mTextarea} value={value} onChange={(e) => onChange(e.target.value)} />
      ) : field.type === "select" ? (
        <select
          id={id}
          className={mInput}
          value={value}
          disabled={field.lockedWhen?.(values, options) ?? false}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">Select…</option>
          {fieldOptions(field, values, options).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : field.type === "bool" ? (
        <label className="flex min-h-12 items-center gap-3 text-field">
          <input
            id={id}
            type="checkbox"
            className="h-6 w-6 accent-primary"
            checked={value === "true"}
            onChange={(e) => onChange(e.target.checked ? "true" : "false")}
          />
          {field.hint ?? "Yes"}
        </label>
      ) : (
        <input
          id={id}
          type={field.type === "datetime" ? "datetime-local" : field.type === "date" ? "date" : "text"}
          inputMode={field.type === "number" ? "decimal" : undefined}
          className={mInput}
          value={value}
          onChange={(e) => onChange(field.type === "number" ? e.target.value.replace(",", ".") : e.target.value)}
        />
      )}
      <ErrorLine>{error}</ErrorLine>
    </div>
  );
}

// A new stock document for the phone: header, then (where the document has
// them) its lines — "Add Item" like the PWA. Saving creates the header and
// then each line; if a line fails the header is kept and Save retries only
// the lines that didn't go in.
const plain = (n: number) => String(Number(n.toFixed(4)));

// The storage area stock is taken from, for documents that take stock out:
// a transfer's From (not a RECEIVE), a work order's (stock-usage) area, and
// the area a stock take counts.
function sourceArea(kind: DocKind, values: Values): string | null {
  if (kind === "transfers") return values.transfer_type === "RECEIVE" ? null : values.from_storage_area_id || null;
  if (kind === "work-orders" || kind === "stock-takes") return values.storage_area_id || null;
  return null;
}

// New documents start at my kit: stock usage and stock takes from it, and
// transfers handing stock out of it.
function kitDefaults(kind: DocKind, values: Values, myKit: string | null): Values {
  if (!myKit) return values;
  if (kind === "work-orders" || kind === "stock-takes") return { ...values, storage_area_id: values.storage_area_id || myKit };
  if (kind === "transfers") return { ...values, from_storage_area_id: values.from_storage_area_id || myKit };
  return values;
}

export function DocForm({
  kind,
  options,
  timeZone,
  onHand,
  myKit,
}: {
  kind: DocKind;
  options: Options;
  timeZone: string;
  // Stock on hand per item and storage area, and the signed-in technician's kit.
  onHand: OnHand[];
  myKit: string | null;
}) {
  const router = useRouter();
  const cfg = DOC_CONFIG[kind];
  // Office-only fields (prices, batches on a count) stay off the phone form.
  const lineCfg = cfg.line && !cfg.line.noAdd
    ? { ...cfg.line, fields: cfg.line.fields.filter((f) => !f.officeOnly) }
    : null;

  const [values, setValues] = useState<Values>(() => kitDefaults(kind, initial(cfg.header, timeZone), myKit));
  // Stock usage starts at the site the technician last opened (MWTS spec R4).
  // Read after mounting: the browser's storage isn't there on the server.
  useEffect(() => {
    if (!cfg.header.some((f) => f.key === "location_id")) return;
    const last = getLastSite();
    if (!options.sites.some((o) => o.value === last && !o.inactive)) return;
    setTimeout(() => setValues((v) => (v.location_id ? v : { ...v, location_id: last })), 0);
  }, [cfg.header, options.sites]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [lines, setLines] = useState<Line[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [docId, setDocId] = useState<string | null>(null);
  const [adding, setAdding] = useState<Values | null>(null);
  const [lineErrors, setLineErrors] = useState<Record<string, string>>({});
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [isPending, startTransition] = useTransition();

  const label = (f: Field, v: string) =>
    f.type === "select" ? (options[f.options!].find((o) => o.value === v)?.label ?? v) : v;

  function save() {
    setError(null);
    const found = validate(cfg.header, values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    if (lineCfg && lines.length === 0 && kind !== "loads") {
      setError("Add at least one item.");
      return;
    }

    startTransition(async () => {
      let id = docId;
      if (!id) {
        const res = await saveHeader(kind, null, toWire(cfg.header, values, timeZone));
        if (res.error || !res.id) {
          setError(res.error ?? "Could not save.");
          return;
        }
        id = res.id;
        setDocId(id);
        if (values.location_id) setLastSite(values.location_id);
      }
      if (lineCfg) {
        const remaining = [...lines];
        for (const line of lines) {
          const res = await saveLine(kind, id, null, toWire(lineCfg.fields, line.values, timeZone));
          if (res.error) {
            setLines(remaining);
            setError(`${res.error} The document was saved; fix the remaining items and Save again.`);
            return;
          }
          remaining.shift();
        }
      }
      router.push(`/m/stock/${kind}?saved=${encodeURIComponent(`${cfg.label} saved`)}`);
      router.refresh();
    });
  }

  // What the source area holds, per item.
  const source = sourceArea(kind, values);
  const available = new Map(onHand.filter((r) => r.storage_area_id === source).map((r) => [r.item_id, r.qty]));
  // Taking stock out (not a stock take, not a return to stock): only what is there.
  const takesOut = (line: Values | null) => !!source && kind !== "stock-takes" && line?.is_return !== "true";
  const lineOptions: Options = {
    ...options,
    items: options.items
      .filter((o) => !takesOut(adding) || (available.get(o.value) ?? 0) > 0 || o.value === adding?.item_id)
      .map((o) =>
        source
          ? { ...o, label: `${o.label} · ${plain(available.get(o.value) ?? 0)} ${kind === "stock-takes" ? "expected" : "in stock"}` }
          : o,
      ),
  };

  function addLine() {
    if (!lineCfg || !adding) return;
    const found = validate(lineCfg.fields, adding);
    if (takesOut(adding) && adding.item_id && !found.qty) {
      const have = available.get(adding.item_id) ?? 0;
      const taken = lines.filter((l) => l.values.item_id === adding.item_id).reduce((s, l) => s + Number(l.values.qty), 0);
      if (Number(adding.qty) > have - taken) found.qty = `Only ${plain(have - taken)} in stock there.`;
    }
    setLineErrors(found);
    if (Object.keys(found).length > 0) return;
    setLines((prev) => [...prev, { key: crypto.randomUUID(), values: adding }]);
    setAdding(null);
  }

  return (
    <div className="m-enter flex-1 px-4 pt-4 pb-[96px]">
      {error && <p role="alert" className="mb-3 rounded-card bg-danger-bg px-3.5 py-2.5 text-[15px] text-danger">{error}</p>}

      {cfg.header
        .filter((f) => !f.showWhen || f.showWhen(values))
        .map((f) => (
          <FieldInput
            key={f.key}
            idPrefix="h"
            field={f}
            value={values[f.key] ?? ""}
            values={values}
            options={options}
            error={errors[f.key]}
            onChange={(v) =>
              setValues((prev) => {
                const next = { ...prev, [f.key]: v };
                return cfg.derive ? cfg.derive(next, options, f.key) : next;
              })
            }
          />
        ))}

      {lineCfg && (
        <div className="mt-5">
          {lines.length > 0 && (
            <ul className="mb-3 divide-y divide-divider overflow-hidden rounded-card border border-border bg-card shadow-raised">
              {lines.map((l) => (
                <li key={l.key} className="flex items-start gap-2 py-2.5 pr-1 pl-3.5">
                  <div className="min-w-0 flex-1 text-field">
                    {lineCfg.fields
                      .filter((f) => f.type !== "bool" || l.values[f.key] === "true")
                      .filter((f) => f.type !== "datetime")
                      .map((f) => (
                        <div key={f.key} className="flex justify-between gap-3">
                          <span className="text-[15px] leading-6 text-muted">{f.type === "bool" ? "" : f.label}</span>
                          <span className="text-right">{f.type === "bool" ? f.label : label(f, l.values[f.key])}</span>
                        </div>
                      ))}
                  </div>
                  <button
                    type="button"
                    aria-label="Remove item"
                    disabled={isPending}
                    onClick={() => setLines((prev) => prev.filter((p) => p.key !== l.key))}
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-card text-muted m-press active:bg-hover"
                  >
                    <XIcon className="h-5 w-5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            disabled={isPending}
            className={mBtnSecondary}
            onClick={() => {
              setLineErrors({});
              setAdding(initial(lineCfg.fields, timeZone));
            }}
          >
            <PlusIcon className="h-5 w-5" />
            Add item
          </button>
        </div>
      )}

      <FormFooter>
        <button type="button" className={mBtnSecondary} disabled={isPending} onClick={() => setConfirmCancel(true)}>
          Cancel
        </button>
        <button type="button" className={mBtnPrimary} disabled={isPending} onClick={save}>
          {isPending ? "Saving…" : "Save"}
        </button>
      </FormFooter>

      <ConfirmDialog
        open={confirmCancel}
        onProceed={() => router.push(docId ? `/m/stock/${kind}` : "/m/stock")}
        onCancel={() => setConfirmCancel(false)}
      />

      {lineCfg && adding && (
        <Sheet
          title={`Add ${lineCfg.label}`}
          onClose={() => setAdding(null)}
          footer={
            <div className="flex w-full justify-between gap-3">
              <button type="button" className={mBtnSecondary} onClick={() => setAdding(null)}>
                Cancel
              </button>
              <button type="button" className={mBtnPrimary} onClick={addLine}>
                Add
              </button>
            </div>
          }
        >
          <div className="p-4">
            {lineCfg.fields.map((f) => (
              <FieldInput
                key={f.key}
                idPrefix="l"
                field={f}
                value={adding[f.key] ?? ""}
                values={adding}
                options={lineOptions}
                error={lineErrors[f.key]}
                onChange={(v) => setAdding((prev) => (prev ? { ...prev, [f.key]: v } : prev))}
              />
            ))}
          </div>
        </Sheet>
      )}
    </div>
  );
}
