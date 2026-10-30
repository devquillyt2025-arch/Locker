"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import {
  createVaultRow,
  isReencryptedField,
  isVaultParams,
  listEncryptedFields,
  resetVault,
  rotateVault,
  type EncryptedField,
  type ReencryptedField,
} from "@/lib/vault";
import type { VaultParams } from "@/lib/vault-crypto";

// Every action here moves only ciphertext and key-derivation params. The
// passphrase and the key stay in the browser (components/vault/vault-store.tsx).

export type VaultActionResult = { ok: true; message?: string } | { ok: false; error: string };

export async function setupVaultAction(params: VaultParams): Promise<VaultActionResult> {
  const user = await requireUser();
  if (!isVaultParams(params)) return { ok: false, error: "Something was wrong with the new passphrase. Try again." };
  if (!(await createVaultRow(user.id, params))) {
    return { ok: false, error: "A passphrase is already set up. Reload the page and unlock with it." };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Every encrypted secret (live and trashed cards) — for re-encrypting under a new passphrase. */
export async function encryptedFieldsAction(): Promise<EncryptedField[]> {
  const user = await requireUser();
  return listEncryptedFields(user.id);
}

export async function changePassphraseAction(
  params: VaultParams,
  updates: ReencryptedField[]
): Promise<VaultActionResult> {
  const user = await requireUser();
  if (!isVaultParams(params) || !Array.isArray(updates) || !updates.every(isReencryptedField)) {
    return { ok: false, error: "Something was wrong with the re-encrypted details. Nothing was changed." };
  }
  const result = await rotateVault(user.id, params, updates);
  if (result === "stale") {
    return { ok: false, error: "Your secrets changed while this was running. Nothing was changed — try again." };
  }
  if (result === "no-vault") return { ok: false, error: "No passphrase is set up yet." };
  revalidatePath("/", "layout");
  return { ok: true, message: `Passphrase changed — ${updates.length} secret${updates.length === 1 ? "" : "s"} re-encrypted` };
}

/** Forgotten passphrase: empties every encrypted secret and removes the vault. */
export async function resetVaultAction(confirmation: string): Promise<VaultActionResult> {
  const user = await requireUser();
  if (confirmation !== "ERASE") return { ok: false, error: 'Type ERASE to confirm.' };
  const emptied = await resetVault(user.id);
  revalidatePath("/", "layout");
  return {
    ok: true,
    message: `Secrets erased (${emptied}). Set a new passphrase, then fill them in again.`,
  };
}
