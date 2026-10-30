"use client";

import * as React from "react";
import { toast } from "sonner";
import { useVault } from "@/components/vault/vault-store";
import type { CardWithDetails, FieldInput } from "@/lib/cards";

// The card form's detail rows, including secret ones. A secret is edited in
// plain text only while the vault is unlocked; every change is encrypted right
// away, and only that ciphertext is ever put in the form payload. While locked,
// a saved secret stays sealed and is passed through untouched.

export type Sealed = { iv: string; value: string; masked: string | null; /** the plaintext it encrypts, if known here */ of: string | null };

export type FieldRow = {
  id: string;
  key: string;
  /** Plain text being edited; "" for a sealed secret that isn't opened. */
  value: string;
  isSecret: boolean;
  sealed: Sealed | null;
  /** Secret only: its plain text is in `value` and can be edited. */
  opened: boolean;
  /** Pre-filled by a card-type template and not touched yet. */
  fromTemplate?: boolean;
};

let seq = 0;
const rowId = () => `row-${++seq}`;

export function rowsFromCard(card?: CardWithDetails): FieldRow[] {
  return (card?.fields ?? []).map((f) => ({
    id: rowId(),
    key: f.key,
    value: f.isSecret ? "" : f.value,
    isSecret: f.isSecret,
    sealed: f.isSecret && f.iv ? { iv: f.iv, value: f.value, masked: f.masked, of: null } : null,
    opened: false,
  }));
}

export function newRow(key = "", isSecret = false, fromTemplate = false): FieldRow {
  return { id: rowId(), key, value: "", isSecret, sealed: null, opened: false, fromTemplate };
}

const needsSealing = (r: FieldRow) => r.isSecret && r.opened && r.value !== "" && r.sealed?.of !== r.value;

export function useFieldRows(initial: () => FieldRow[]) {
  const vault = useVault();
  const [rows, setRows] = React.useState<FieldRow[]>(initial);
  const unlocked = vault.status === "unlocked";

  // Unlocked: open every secret (decrypt saved ones into the input).
  // Locked: close them again, dropping the plain text from memory.
  React.useEffect(() => {
    let cancelled = false;
    if (!unlocked) {
      setRows((prev) =>
        prev.some((r) => r.isSecret && r.opened)
          ? prev.map((r) => (r.isSecret && r.opened ? { ...r, value: "", opened: false } : r))
          : prev
      );
      return;
    }
    (async () => {
      const opened = new Map<string, string>();
      for (const r of rows) {
        if (!r.isSecret || r.opened) continue;
        if (!r.sealed) {
          opened.set(r.id, "");
          continue;
        }
        try {
          opened.set(r.id, (await vault.reveal({ isSecret: true, iv: r.sealed.iv, value: r.sealed.value })) ?? "");
        } catch {
          toast.error(`Couldn't decrypt “${r.key}”.`);
        }
      }
      if (cancelled || opened.size === 0) return;
      setRows((prev) =>
        prev.map((r) =>
          opened.has(r.id) && !r.opened
            ? { ...r, value: opened.get(r.id)!, opened: true, sealed: r.sealed ? { ...r.sealed, of: opened.get(r.id)! } : null }
            : r
        )
      );
    })();
    return () => {
      cancelled = true;
    };
    // Re-run when a secret row appears or the vault opens/closes; not on every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlocked, rows.filter((r) => r.isSecret && !r.opened).map((r) => r.id).join(",")]);

  // Encrypt each secret as it is typed.
  const pendingKey = rows.filter(needsSealing).map((r) => `${r.id}:${r.value}`).join("|");
  React.useEffect(() => {
    if (!unlocked || !pendingKey) return;
    let cancelled = false;
    (async () => {
      for (const r of rows.filter(needsSealing)) {
        const s = await vault.seal(r.value);
        if (cancelled) return;
        setRows((prev) => prev.map((x) => (x.id === r.id && x.value === r.value ? { ...x, sealed: { ...s, of: r.value } } : x)));
      }
    })().catch(() => toast.error("Couldn't encrypt a secret. Unlock and try again."));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlocked, pendingKey]);

  const update = (id: string, patch: Partial<FieldRow>) =>
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch, fromTemplate: false } : r)));

  /** Flip a row between plain and secret; asks to unlock when it has to. */
  async function toggleSecret(id: string) {
    const row = rows.find((r) => r.id === id);
    if (!row) return;
    if (!(await vault.requestUnlock())) return;
    if (!row.isSecret) {
      update(id, { isSecret: true, opened: true, sealed: null });
      return;
    }
    // Secret → plain: we need its plain text.
    let plain = row.value;
    if (!row.opened && row.sealed) {
      plain = (await vault.reveal({ isSecret: true, iv: row.sealed.iv, value: row.sealed.value })) ?? "";
    }
    update(id, { isSecret: false, opened: false, sealed: null, value: plain });
  }

  const encrypting = rows.some(needsSealing);

  /** What the server gets: secrets only as ciphertext. Untouched empty rows are dropped. */
  const payload: FieldInput[] = rows
    .filter((r) => !(r.key.trim() === "" && r.value === "" && !r.sealed))
    .filter((r) => !(r.fromTemplate && r.value === "" && !r.sealed))
    .map((r) => {
      if (!r.isSecret) return { key: r.key, value: r.value, isSecret: false, iv: null, masked: null };
      const s = r.opened ? (r.value === "" ? null : r.sealed?.of === r.value ? r.sealed : null) : r.sealed;
      return s
        ? { key: r.key, value: s.value, isSecret: true, iv: s.iv, masked: s.masked }
        : { key: r.key, value: "", isSecret: true, iv: null, masked: null };
    });

  return { rows, setRows, update, toggleSecret, encrypting, payload, unlocked, requestUnlock: vault.requestUnlock };
}
