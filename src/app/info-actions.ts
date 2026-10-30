"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { CARD_TYPES, type CardType } from "@/db/schema";
import { addFieldToCard, createCard, findCardByTitle } from "@/lib/cards";
import { fieldInputSchema } from "@/lib/validation";
import { readPendingSecrets, removePendingSecrets, type PendingSecret } from "@/lib/pending-secrets";
import { isCiphertext, isIv, isMaskHint } from "@/lib/vault-crypto";

export type InfoActionResult = { ok: true; message: string; cardId?: string } | { ok: false; error: string };

type Subject = { cardId: string } | { newCard: { title: string; type: CardType } };

/**
 * "Add info": one detail onto an existing card, or onto a new card made for it.
 * A secret arrives already encrypted by the browser — the field schema refuses
 * it otherwise.
 */
export async function addInfoAction(
  subject: Subject,
  field: { key: string; value: string; isSecret: boolean; iv: string | null; masked: string | null }
): Promise<InfoActionResult> {
  const user = await requireUser();
  const parsed = fieldInputSchema.safeParse(field);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid detail" };
  if (!parsed.data.isSecret && parsed.data.value === "") return { ok: false, error: "Enter a value." };

  let cardId: string;
  if ("cardId" in subject && typeof subject.cardId === "string") {
    cardId = subject.cardId;
  } else if ("newCard" in subject) {
    const title = String(subject.newCard?.title ?? "").trim();
    const type = CARD_TYPES.find((t) => t === subject.newCard?.type);
    if (!title) return { ok: false, error: "Give the new card a name." };
    if (!type) return { ok: false, error: "Pick a type for the new card." };
    const existing = await findCardByTitle(user.id, title);
    cardId =
      existing?.id ??
      (await createCard(user.id, { type, title, aliases: [], tags: [], notes: "", fields: [], links: [] })).id;
  } else {
    return { ok: false, error: "Pick where this detail belongs." };
  }

  const result = await addFieldToCard(user.id, cardId, parsed.data);
  if (result === "missing") return { ok: false, error: "That card doesn't exist any more." };
  if (result === "exists") {
    return { ok: false, error: `That card already has “${parsed.data.key}”. Edit the card to change it.` };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: `Saved “${parsed.data.key}”`, cardId };
}

// ---- secrets found in the documents, waiting in data/ to be encrypted

/** Only on the computer holding the documents; empty elsewhere. */
export async function pendingSecretsAction(): Promise<PendingSecret[]> {
  await requireUser();
  return readPendingSecrets();
}

export type EncryptedPending = { id: string; iv: string; value: string; masked: string | null };

/**
 * Saves pending secrets the browser has just encrypted, then drops them from
 * the local file. A secret whose card already has a filled-in field of the same
 * name is not overwritten; it is reported and dropped too.
 */
export async function savePendingSecretsAction(items: EncryptedPending[]): Promise<InfoActionResult> {
  const user = await requireUser();
  if (
    !Array.isArray(items) ||
    !items.every((i) => typeof i?.id === "string" && isIv(i.iv) && isCiphertext(i.value) && (i.masked === null || isMaskHint(i.masked)))
  ) {
    return { ok: false, error: "Something was wrong with the encrypted details. Nothing was saved." };
  }

  const pending = new Map((await readPendingSecrets()).map((p) => [p.id, p]));
  let saved = 0;
  const kept: string[] = [];
  const done: string[] = [];
  for (const item of items) {
    const source = pending.get(item.id);
    if (!source) continue; // already saved by another tab
    const card =
      (await findCardByTitle(user.id, source.cardTitle)) ??
      (await createCard(user.id, { type: source.cardType, title: source.cardTitle, aliases: [], tags: [], notes: "", fields: [], links: [] }));
    const result = await addFieldToCard(user.id, card.id, {
      key: source.key,
      value: item.value,
      isSecret: true,
      iv: item.iv,
      masked: item.masked,
    });
    if (result === "added") saved++;
    else kept.push(`${source.cardTitle} → ${source.key}`);
    done.push(item.id);
  }
  await removePendingSecrets(done);
  revalidatePath("/", "layout");
  const skipped = kept.length ? ` ${kept.length} skipped (already filled in): ${kept.join(", ")}.` : "";
  return { ok: true, message: `${saved} secret detail${saved === 1 ? "" : "s"} encrypted and saved.${skipped}` };
}
