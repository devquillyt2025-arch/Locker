import { and, eq, notInArray, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { documents } from "@/db/schema";
import { listDocuments } from "@/lib/docs";
import { readUploads } from "@/lib/drive-store";
import { compareDocs, type DocFile, type DocsIndex, type DriveUpload } from "@/lib/docs-types";

// The document list lives in docs/ on one computer. A deployed copy has no such
// folder, so the list (and where each file sits on Google Drive) is also saved
// in the locker.documents table, and read back from there when docs/ is absent.
// The files themselves never go into the database.

export type LoadedDocs = {
  index: DocsIndex;
  /** Drive links from the database; null when the index came from the disk. */
  dbUploads: Record<string, DriveUpload> | null;
};

const KINDS: readonly DocFile["kind"][] = ["pdf", "image", "text", "office", "other"];

/** The docs folder if this machine has one; otherwise the saved copy. Never throws. */
export async function loadDocsIndex(userId: string): Promise<LoadedDocs> {
  const disk = await listDocuments();
  if (disk.available) return { index: disk, dbUploads: null };
  try {
    return await readSavedDocs(userId);
  } catch (err) {
    // e.g. the table doesn't exist yet: behave exactly as before (no documents).
    console.error("loadDocsIndex: saved document list unavailable", err);
    return { index: disk, dbUploads: null };
  }
}

async function readSavedDocs(userId: string): Promise<LoadedDocs> {
  const rows = await db.select().from(documents).where(eq(documents.userId, userId));
  if (rows.length === 0) return { index: { available: false, source: "database", root: "", files: [] }, dbUploads: null };

  const uploads: Record<string, DriveUpload> = {};
  const files: DocFile[] = rows.map((r) => {
    if (r.driveFileId && r.driveUrl) uploads[r.path] = { fileId: r.driveFileId, url: r.driveUrl };
    return {
      path: r.path,
      name: r.name,
      folder: r.folder,
      top: r.top,
      ext: r.ext,
      kind: (KINDS as readonly string[]).includes(r.kind) ? (r.kind as DocFile["kind"]) : "other",
      size: r.size,
      modified: r.modified,
      description: r.description,
      original: r.original,
      absolutePath: r.absolutePath,
      // No local copy to serve here, so the name and icon open the file on Drive.
      url: r.driveUrl ?? null,
    };
  });
  files.sort(compareDocs);

  // The docs folder is the saved path minus the file's own relative path.
  const first = files[0];
  const root = first.absolutePath.length > first.path.length ? first.absolutePath.slice(0, first.absolutePath.length - first.path.length - 1) : "";
  return { index: { available: true, source: "database", root, files }, dbUploads: uploads };
}

export type SyncResult = { saved: number; removed: number; onDrive: number };

/**
 * Saves the current document list and Drive links into the database so the
 * deployed copy can show them. Does nothing (returns null) unless this machine
 * really has a docs folder with files in it, so running it somewhere without
 * the documents can never wipe the saved list.
 */
export async function syncDocsToDb(userId: string): Promise<SyncResult | null> {
  const index = await listDocuments();
  if (!index.available || index.files.length === 0) return null;
  const uploads = (await readUploads()).files;

  const rows = index.files.map((f) => {
    const up = uploads[f.path];
    return {
      userId,
      path: f.path,
      name: f.name,
      folder: f.folder,
      top: f.top,
      ext: f.ext,
      kind: f.kind,
      size: f.size,
      modified: Math.round(f.modified),
      description: f.description,
      original: f.original,
      absolutePath: f.absolutePath,
      driveFileId: up?.fileId ?? null,
      driveUrl: up?.url ?? null,
      uploadedAt: up ? new Date(up.uploadedAt) : null,
    };
  });

  return db.transaction(async (tx) => {
    await tx
      .insert(documents)
      .values(rows)
      .onConflictDoUpdate({
        target: [documents.userId, documents.path],
        set: {
          name: sql`excluded.name`,
          folder: sql`excluded.folder`,
          top: sql`excluded.top`,
          ext: sql`excluded.ext`,
          kind: sql`excluded.kind`,
          size: sql`excluded.size`,
          modified: sql`excluded.modified`,
          description: sql`excluded.description`,
          original: sql`excluded.original`,
          absolutePath: sql`excluded.absolute_path`,
          driveFileId: sql`excluded.drive_file_id`,
          driveUrl: sql`excluded.drive_url`,
          uploadedAt: sql`excluded.uploaded_at`,
          syncedAt: sql`now()`,
        },
      });
    // Files that were trashed or moved since the last sync.
    const removed = await tx
      .delete(documents)
      .where(and(eq(documents.userId, userId), notInArray(documents.path, rows.map((r) => r.path))))
      .returning({ id: documents.id });
    return { saved: rows.length, removed: removed.length, onDrive: rows.filter((r) => r.driveFileId).length };
  });
}

/** Best-effort sync after a change made through the app. Never throws: the change itself already succeeded. */
export async function syncDocsQuietly(userId: string): Promise<void> {
  try {
    await syncDocsToDb(userId);
  } catch (err) {
    console.error("syncDocsToDb failed", err);
  }
}
