// Saves the document list in docs/ — and where each file sits on Google Drive —
// into the database, so the deployed copy (which has no docs/ folder) can show
// every document with its Drive link. Only metadata is saved, never the files.
//
// Safe to re-run: it updates what changed and removes what is gone. It does
// nothing if this machine has no docs folder, so it can't empty the saved list.
// The app also runs this itself after a Drive upload or a Trash/Restore.
//
//   npm run db:sync-docs
import { syncDocsToDb } from "../src/lib/docs-db";

const userId = process.env.IMPORT_USER_ID ?? "00000000-0000-0000-0000-000000000001";

async function main() {
  const result = await syncDocsToDb(userId);
  if (!result) {
    console.log("No docs folder with files in it here — nothing saved.");
    process.exit(1);
  }
  console.log(
    `Saved ${result.saved} documents (${result.onDrive} on Drive, ${result.saved - result.onDrive} not), removed ${result.removed} that are gone.`
  );
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
