"use client";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button, Field, inputCls, Modal } from "./ui";
import type { CollectionName, Item } from "@/lib/store/backend";
import { useFinance } from "@/lib/store/finance-context";

export interface FieldDef {
  key: string;
  label: string;
  type: "text" | "number" | "money" | "select" | "date" | "checkbox" | "textarea";
  options?: { value: string; label: string }[];
  required?: boolean;
  hint?: string;
  placeholder?: string;
  min?: number;
  max?: number;
  showIf?: (values: Record<string, unknown>) => boolean;
  half?: boolean;
}

type Values = Record<string, unknown>;

function coerce(fields: FieldDef[], values: Values) {
  const out: Values = {};
  for (const f of fields) {
    if (f.showIf && !f.showIf(values)) {
      out[f.key] = null;
      continue;
    }
    const v = values[f.key];
    if (f.type === "number" || f.type === "money") out[f.key] = v === "" || v == null ? null : Number(v);
    else if (f.type === "checkbox") out[f.key] = Boolean(v);
    else out[f.key] = v === "" || v == null ? null : String(v);
  }
  return out;
}

export function EntityForm({
  open,
  onClose,
  title,
  collection,
  fields,
  initial,
  defaults,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  collection: CollectionName;
  fields: FieldDef[];
  initial?: Item | null;
  defaults?: Values;
  onSaved?: (item: Item) => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      {open && <FormBody key={initial?.id ?? "new"} {...{ onClose, collection, fields, initial, defaults, onSaved }} />}
    </Modal>
  );
}

function FormBody({
  onClose,
  collection,
  fields,
  initial,
  defaults,
  onSaved,
}: {
  onClose: () => void;
  collection: CollectionName;
  fields: FieldDef[];
  initial?: Item | null;
  defaults?: Values;
  onSaved?: (item: Item) => void;
}) {
  const { create, update, remove } = useFinance();
  const [values, setValues] = useState<Values>(() => {
    const v: Values = { ...(defaults ?? {}) };
    for (const f of fields) if (initial && initial[f.key] != null) v[f.key] = initial[f.key];
    return v;
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: string, v: unknown) => setValues((s) => ({ ...s, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const input = coerce(fields, values);
      // Balances and amounts are stored positive; the type decides the direction.
      for (const f of fields) if (f.type === "money" && typeof input[f.key] === "number") input[f.key] = Math.abs(input[f.key] as number);
      const saved = initial ? await update(collection, { ...initial, ...input, id: initial.id }) : await create(collection, input);
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function del() {
    if (!initial) return;
    setBusy(true);
    try {
      await remove(collection, initial.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't delete.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        {fields
          .filter((f) => !f.showIf || f.showIf(values))
          .map((f) => (
            <div key={f.key} className={f.half ? "col-span-2 sm:col-span-1" : "col-span-2"}>
              {f.type === "checkbox" ? (
                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-line px-3 py-2.5 text-sm">
                  <input type="checkbox" className="h-4 w-4 accent-[var(--brand)]" checked={Boolean(values[f.key])} onChange={(e) => set(f.key, e.target.checked)} />
                  <span>{f.label}</span>
                  {f.hint && <span className="ml-auto text-[12px] text-ink-3">{f.hint}</span>}
                </label>
              ) : (
                <Field label={f.label + (f.required ? "" : " (optional)")} hint={f.hint}>
                  {(id) =>
                    f.type === "select" ? (
                      <select id={id} className={inputCls} required={f.required} value={String(values[f.key] ?? "")} onChange={(e) => set(f.key, e.target.value)}>
                        {!f.required && <option value="">–</option>}
                        {f.options?.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    ) : f.type === "textarea" ? (
                      <textarea id={id} className={inputCls + " h-20 py-2"} value={String(values[f.key] ?? "")} placeholder={f.placeholder} onChange={(e) => set(f.key, e.target.value)} />
                    ) : (
                      <input
                        id={id}
                        className={inputCls + (f.type === "money" || f.type === "number" ? " tabular" : "")}
                        type={f.type === "money" || f.type === "number" ? "number" : f.type}
                        inputMode={f.type === "money" ? "decimal" : f.type === "number" ? "numeric" : undefined}
                        step={f.type === "money" ? "0.01" : f.type === "number" ? "any" : undefined}
                        min={f.min}
                        max={f.max}
                        required={f.required}
                        placeholder={f.placeholder}
                        value={values[f.key] == null ? "" : String(values[f.key])}
                        onChange={(e) => set(f.key, e.target.value)}
                      />
                    )
                  }
                </Field>
              )}
            </div>
          ))}
      </div>
      {error && <p className="rounded-xl bg-bad-soft px-3 py-2 text-sm text-bad">{error}</p>}
      <div className="flex items-center justify-between gap-2 pt-1">
        {initial ? (
          <Button type="button" variant="ghost" className="text-bad hover:text-bad" onClick={del} disabled={busy}>
            <Trash2 className="h-4 w-4" /> Delete
          </Button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : initial ? "Save changes" : "Add"}
          </Button>
        </div>
      </div>
    </form>
  );
}

/** Small hook for "add / edit" modals on list pages. */
export function useEditor() {
  const [state, setState] = useState<{ open: boolean; item: Item | null; defaults?: Values }>({ open: false, item: null });
  return {
    open: state.open,
    item: state.item,
    defaults: state.defaults,
    add: (defaults?: Values) => setState({ open: true, item: null, defaults }),
    edit: (item: Item) => setState({ open: true, item }),
    close: () => setState((s) => ({ ...s, open: false })),
  };
}
