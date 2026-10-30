"use client";

import * as React from "react";
import type { CardWithDetails, FieldInput } from "@/lib/cards";

// The card form's detail rows.

export type FieldRow = {
  id: string;
  key: string;
  value: string;
  isSecret: boolean;
  /** Pre-filled by a card-type template and not touched yet. */
  fromTemplate?: boolean;
};

let seq = 0;
const rowId = () => `row-${++seq}`;

export function rowsFromCard(card?: CardWithDetails): FieldRow[] {
  return (card?.fields ?? []).map((f) => ({ id: rowId(), key: f.key, value: f.value, isSecret: f.isSecret }));
}

export function newRow(key = "", isSecret = false, fromTemplate = false): FieldRow {
  return { id: rowId(), key, value: "", isSecret, fromTemplate };
}

export function useFieldRows(initial: () => FieldRow[]) {
  const [rows, setRows] = React.useState<FieldRow[]>(initial);

  const update = (id: string, patch: Partial<FieldRow>) =>
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch, fromTemplate: false } : r)));

  /** What the server gets. Untouched empty rows are dropped. */
  const payload: FieldInput[] = rows
    .filter((r) => !(r.key.trim() === "" && r.value === ""))
    .filter((r) => !(r.fromTemplate && r.value === ""))
    .map((r) => ({ key: r.key, value: r.value, isSecret: r.isSecret }));

  return { rows, setRows, update, payload };
}
