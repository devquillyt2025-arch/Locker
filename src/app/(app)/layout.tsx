import { cookies } from "next/headers";
import { listCards, listTrashedCards } from "@/lib/cards";
import { listTrashedDocs } from "@/lib/docs-trash";
import { loadDocsIndex } from "@/lib/docs-db";
import { getDriveStatus } from "@/lib/drive";
import { readUploads } from "@/lib/drive-store";
import { requireUser } from "@/lib/auth";
import { getVault } from "@/lib/vault";
import { readPendingSecrets } from "@/lib/pending-secrets";
import { withRetry } from "@/lib/retry";
import { AppShell } from "@/components/shell/app-shell";
import { CardsProvider } from "@/components/cards/cards-store";
import { DocsProvider } from "@/components/docs/docs-store";
import { TrashProvider } from "@/components/trash/trash-store";
import { VaultProvider } from "@/components/vault/vault-store";

// The whole vault is loaded once here and handed to the client (see
// CardsProvider). This layout reads the collapsed-sidebar cookie and the
// session, so it renders per request — but it does NOT re-run when you
// navigate between pages, only on a full load or after a save/delete
// revalidates it.
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [cards, trashedCards, trashedDocs, loadedDocs, localDrive, uploadState, cookieStore, vault, pendingSecrets] = await Promise.all([
    withRetry(() => listCards(user.id)),
    withRetry(() => listTrashedCards(user.id)),
    listTrashedDocs().catch(() => []), // the Trash folder is optional local data

    loadDocsIndex(user.id), // never throws: the docs folder, else the saved copy, else "not available"
    getDriveStatus(),
    readUploads(),
    cookies(),
    withRetry(() => getVault(user.id)),
    readPendingSecrets(), // only on the computer holding docs/; [] elsewhere
  ]);
  const { index: docsIndex, dbUploads } = loadedDocs;
  const uploads = dbUploads ?? Object.fromEntries(
    Object.entries(uploadState.files).map(([rel, u]) => [rel, { fileId: u.fileId, url: u.url }])
  );
  // Without the files here nothing can be uploaded or connected, so don't offer it.
  const drive = docsIndex.source === "database" ? { configured: false, connected: false, email: null } : localDrive;
  const docs = { ...docsIndex, drive, uploads };

  return (
    <CardsProvider cards={cards}>
      <TrashProvider trash={{ cards: trashedCards, docs: trashedDocs }}>
      <DocsProvider docs={docs}>
      <VaultProvider params={vault} pendingSecrets={pendingSecrets.length}>
        <AppShell
          email={user.email}
          defaultCollapsed={cookieStore.get("locker_sidebar")?.value === "collapsed"}
        >
          {children}
        </AppShell>
      </VaultProvider>
      </DocsProvider>
      </TrashProvider>
    </CardsProvider>
  );
}
