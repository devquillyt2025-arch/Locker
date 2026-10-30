// Adds details read off the documents to Locker's cards (the Info tab).
//
// Reads data/info-facts.json — local and git-ignored, because it is personal
// data and this repository is public:
//
//   { "subjects": [ { "title": "Karnataka Bank Account", "type": "bank",
//       "facts": [ { "key": "IFSC", "value": "KARB0000123", "secret": false,
//                    "source": "Banking/Karnataka Bank/…jpg" } ] } ] }
//
// Plain details go straight onto the card with that title (created if
// missing). Secret ones never touch the database here: they are queued in
// data/pending-secrets.json, and the Info tab encrypts them in the browser
// with the owner's passphrase before saving.
//
// Safe to re-run: a detail the card already has is skipped, and a different
// value is reported as a conflict — never overwritten.
//
//   npm run db:import-info
import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { CARD_TYPES, type CardType } from "../src/db/schema";
import { addFieldToCard, createCard, findCardByTitle, getCard } from "../src/lib/cards";
import { readPendingSecrets, writePendingSecrets, type PendingSecret } from "../src/lib/pending-secrets";

const userId = process.env.IMPORT_USER_ID ?? "00000000-0000-0000-0000-000000000001";
const dataDir = process.env.LOCKER_DATA_DIR ?? path.join(process.cwd(), "data");
const factsFile = process.env.INFO_FACTS_FILE ?? path.join(dataDir, "info-facts.json");

type Fact = { key: string; value: string; secret?: boolean; source?: string };
type Subject = { title: string; type: CardType; aliases?: string[]; facts: Fact[] };

const same = (a: string, b: string) => a.replace(/\s+/g, " ").trim().toLowerCase() === b.replace(/\s+/g, " ").trim().toLowerCase();

async function main() {
  const { subjects } = JSON.parse(await fs.readFile(factsFile, "utf8")) as { subjects: Subject[] };
  const pending = await readPendingSecrets();
  let added = 0;
  let unchanged = 0;
  let queued = 0;
  let created = 0;
  const conflicts: string[] = [];

  for (const s of subjects) {
    if (!CARD_TYPES.includes(s.type)) throw new Error(`${s.title}: unknown type ${s.type}`);
    let card = await findCardByTitle(userId, s.title);
    if (!card) {
      const made = await createCard(userId, { type: s.type, title: s.title, aliases: s.aliases ?? [], tags: [], notes: "", fields: [], links: [] });
      card = { id: made.id, type: made.type };
      created++;
      console.log(`created  ${s.title}`);
    }
    const current = (await getCard(userId, card.id))!;

    for (const fact of s.facts) {
      const value = fact.value.trim();
      const existing = current.fields.find((f) => same(f.key, fact.key));

      if (fact.secret) {
        if (existing && existing.value !== "") {
          unchanged++; // already saved (encrypted) — can't compare without the passphrase
          continue;
        }
        const id = createHash("sha256").update(`${s.title}\n${fact.key}`.toLowerCase()).digest("hex").slice(0, 16);
        const item: PendingSecret = { id, cardTitle: s.title, cardType: s.type, key: fact.key, value, source: fact.source ?? "" };
        const at = pending.findIndex((p) => p.id === id);
        if (at >= 0) pending[at] = item;
        else pending.push(item);
        queued++;
        continue;
      }

      if (existing && existing.value !== "") {
        if (same(existing.value, value)) unchanged++;
        else conflicts.push(`${s.title} → ${fact.key}: card has “${existing.value}”, document says “${value}”${fact.source ? ` (${fact.source})` : ""}`);
        continue;
      }
      const result = await addFieldToCard(userId, card.id, { key: fact.key, value, isSecret: false });
      if (result === "added") added++;
      else unchanged++;
    }
  }

  await writePendingSecrets(pending);
  console.log(`\nDone: ${added} details added, ${unchanged} already there, ${created} cards created, ${queued} secrets waiting (${pending.length} in the queue).`);
  if (pending.length > 0) console.log("Open Info in Locker on this computer and press “Encrypt & save” to store the secrets.");
  if (conflicts.length) {
    console.log(`\n${conflicts.length} conflict(s) left as they are:`);
    for (const c of conflicts) console.log(`  - ${c}`);
  }
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
