import { and, eq, isNotNull } from "drizzle-orm";
import { db } from "@/db/client";
import { fields, vaults } from "@/db/schema";
import { KDF, isCiphertext, isIv, isMaskHint, type VaultParams } from "@/lib/vault-crypto";

// Server side of the secret-field vault. It only ever stores and hands back
// ciphertext: the passphrase, the key and every plaintext stay in the browser.

export async function getVault(userId: string): Promise<VaultParams | null> {
  const [row] = await db.select().from(vaults).where(eq(vaults.userId, userId));
  return row
    ? { kdf: row.kdf, iterations: row.iterations, salt: row.salt, checkIv: row.checkIv, checkValue: row.checkValue }
    : null;
}

/** Shape check for params coming from the browser. */
export function isVaultParams(p: unknown): p is VaultParams {
  if (!p || typeof p !== "object") return false;
  const v = p as Record<string, unknown>;
  return (
    v.kdf === KDF &&
    typeof v.iterations === "number" &&
    Number.isInteger(v.iterations) &&
    v.iterations >= 100_000 &&
    v.iterations <= 10_000_000 &&
    typeof v.salt === "string" &&
    /^[A-Za-z0-9+/]{22}==$/.test(v.salt) && // 16 bytes
    isIv(v.checkIv) &&
    isCiphertext(v.checkValue)
  );
}

/** False if this owner already has a vault (a second one would orphan every secret). */
export async function createVaultRow(userId: string, params: VaultParams): Promise<boolean> {
  const rows = await db
    .insert(vaults)
    .values({ userId, ...params })
    .onConflictDoNothing({ target: vaults.userId })
    .returning({ userId: vaults.userId });
  return rows.length > 0;
}

export type EncryptedField = { id: string; iv: string; value: string };

/** Every encrypted secret this owner has — on live AND trashed cards. */
export async function listEncryptedFields(userId: string, tx: Pick<typeof db, "select"> = db): Promise<EncryptedField[]> {
  const rows = await tx
    .select({ id: fields.id, iv: fields.iv, value: fields.value })
    .from(fields)
    .where(and(eq(fields.userId, userId), eq(fields.isSecret, true), isNotNull(fields.iv)));
  return rows.map((r) => ({ id: r.id, iv: r.iv!, value: r.value }));
}

export type ReencryptedField = EncryptedField & { masked: string | null };

/**
 * Switches to a new passphrase: new vault params plus every secret re-encrypted
 * with the new key, all in one transaction. Refuses ("stale") unless the
 * browser re-encrypted exactly the secrets that exist right now — anything
 * left on the old key would become unreadable.
 */
export async function rotateVault(
  userId: string,
  params: VaultParams,
  updates: ReencryptedField[]
): Promise<"ok" | "stale" | "no-vault"> {
  return db.transaction(async (tx) => {
    const [vault] = await tx.select({ userId: vaults.userId }).from(vaults).where(eq(vaults.userId, userId)).for("update");
    if (!vault) return "no-vault";

    const current = await listEncryptedFields(userId, tx);
    const want = new Set(current.map((f) => f.id));
    const got = new Set(updates.map((u) => u.id));
    if (want.size !== got.size || [...want].some((id) => !got.has(id))) return "stale";

    for (const u of updates) {
      await tx
        .update(fields)
        .set({ iv: u.iv, value: u.value, masked: u.masked })
        .where(and(eq(fields.id, u.id), eq(fields.userId, userId)));
    }
    await tx
      .update(vaults)
      .set({ ...params, updatedAt: new Date() })
      .where(eq(vaults.userId, userId));
    return "ok";
  });
}

export function isReencryptedField(u: unknown): u is ReencryptedField {
  if (!u || typeof u !== "object") return false;
  const v = u as Record<string, unknown>;
  return (
    typeof v.id === "string" &&
    /^[0-9a-f-]{36}$/i.test(v.id) &&
    isIv(v.iv) &&
    isCiphertext(v.value) &&
    (v.masked === null || isMaskHint(v.masked))
  );
}

/**
 * For a forgotten passphrase: the encrypted values can never be read again, so
 * they are emptied (the field names stay, marked secret, ready to refill) and
 * the vault is removed so a new passphrase can be set. Returns how many
 * secrets were emptied.
 */
export async function resetVault(userId: string): Promise<number> {
  return db.transaction(async (tx) => {
    const emptied = await tx
      .update(fields)
      .set({ value: "", iv: null, masked: null })
      .where(and(eq(fields.userId, userId), eq(fields.isSecret, true), isNotNull(fields.iv)))
      .returning({ id: fields.id });
    await tx.delete(vaults).where(eq(vaults.userId, userId));
    return emptied.length;
  });
}
