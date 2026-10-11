"use client";

import * as React from "react";
import { relPathFromFileUrl, type DocsContextValue } from "@/lib/docs-types";

const DocsContext = React.createContext<DocsContextValue | null>(null);

export function useDocs() {
  const ctx = React.useContext(DocsContext);
  if (!ctx) throw new Error("useDocs must be used within DocsProvider");
  return ctx;
}

/** True on a deployed copy that has no docs folder: files can only be reached through Drive. */
export function useIsOnlineCopy() {
  return useDocs().source === "database";
}

/**
 * Where a "/files/…" link should really go. On the computer that holds the
 * files it is the link itself; on the online copy it is that file's page on
 * Drive, or null if the file was never uploaded (nothing to open).
 */
export function useFileHref() {
  const docs = useDocs();
  return React.useCallback(
    (href: string): string | null => {
      if (docs.source !== "database") return href;
      const rel = relPathFromFileUrl(href);
      return rel ? (docs.uploads[rel]?.url ?? null) : href;
    },
    [docs]
  );
}

// Loaded once by the (app) layout next to the cards, so the Documents page
// opens instantly like every other page. Also carries the Google Drive
// connection status and which files are already on Drive.
export function DocsProvider({ docs, children }: { docs: DocsContextValue; children: React.ReactNode }) {
  return <DocsContext.Provider value={docs}>{children}</DocsContext.Provider>;
}
