"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { CARD_TYPES, type CardType } from "@/db/schema";
import { addFieldToCard, createCard, findCardByTitle } from "@/lib/cards";
import { fieldInputSchema } from "@/lib/validation";

export type InfoActionResult = { ok: true; message: string; cardId?: string } | { ok: false; error: string };

type Subject = { cardId: string } | { newCard: { title: string; type: CardType } };

/** "Add info": one detail onto an existing card, or onto a new card made for it. */
export async function addInfoAction(
  subject: Subject,
  field: { key: string; value: string; isSecret: boolean }
): Promise<InfoActionResult> {
  const user = await requireUser();
  const parsed = fieldInputSchema.safeParse(field);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid detail" };
  if (parsed.data.value === "") return { ok: false, error: "Enter a value." };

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
