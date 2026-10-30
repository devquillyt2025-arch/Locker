import { promises as fs } from "node:fs";
import path from "node:path";
import type { CardType } from "@/db/schema";

// Secret details found in the documents (by scripts/import-info.ts) wait here,
// in data/ on this computer (git-ignored, never in the database), until the
// owner unlocks the vault in the browser — which encrypts them and saves only
// the ciphertext. That way a secret never reaches the database unencrypted.
// The file exists only on the machine holding docs/; elsewhere this is empty.

export type PendingSecret = {
  id: string;
  cardTitle: string;
  cardType: CardType;
  key: string;
  value: string;
  /** The document it was read from, relative to docs/. */
  source: string;
};

const dataDir = () => process.env.LOCKER_DATA_DIR ?? path.join(process.cwd(), "data");
const file = () => path.join(dataDir(), "pending-secrets.json");

export async function readPendingSecrets(): Promise<PendingSecret[]> {
  try {
    const parsed = JSON.parse(await fs.readFile(file(), "utf8")) as { items?: PendingSecret[] };
    return Array.isArray(parsed.items) ? parsed.items : [];
  } catch {
    return []; // no file: nothing waiting
  }
}

export async function writePendingSecrets(items: PendingSecret[]): Promise<void> {
  if (items.length === 0) {
    await fs.rm(file(), { force: true });
    return;
  }
  await fs.mkdir(dataDir(), { recursive: true });
  const tmp = `${file()}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify({ items }, null, 2), { encoding: "utf8", mode: 0o600 });
  await fs.rename(tmp, file());
}

/** Drops the given ids from the file (deleting it once empty). */
export async function removePendingSecrets(ids: string[]): Promise<void> {
  const drop = new Set(ids);
  await writePendingSecrets((await readPendingSecrets()).filter((s) => !drop.has(s.id)));
}
