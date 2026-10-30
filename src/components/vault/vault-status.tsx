"use client";

import * as React from "react";
import { LockKeyhole, LockKeyholeOpen } from "lucide-react";
import { useVault } from "./vault-store";
import { cn } from "@/lib/utils";

function minutesLeft(locksAt: number | null) {
  if (!locksAt) return null;
  return Math.max(1, Math.ceil((locksAt - Date.now()) / 60_000));
}

// The sidebar's lock: shows whether secrets are open, and opens/locks them.
export function VaultStatusButton({ collapsed }: { collapsed: boolean }) {
  const vault = useVault();
  const [, tick] = React.useState(0);

  // Keep "4 min left" honest while unlocked.
  React.useEffect(() => {
    if (vault.status !== "unlocked") return;
    const t = window.setInterval(() => tick((n) => n + 1), 15_000);
    return () => window.clearInterval(t);
  }, [vault.status]);

  const unlocked = vault.status === "unlocked";
  const label =
    vault.status === "none" ? "Set up secrets" : unlocked ? "Secrets unlocked" : "Secrets locked";
  const left = unlocked ? minutesLeft(vault.locksAt) : null;

  return (
    <button
      type="button"
      onClick={() => (unlocked ? vault.lock() : void vault.requestUnlock())}
      title={unlocked ? "Lock secrets now" : vault.status === "none" ? "Set a passphrase for secret details" : "Unlock secrets"}
      data-vault-status={vault.status}
      className={cn(
        "group flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm text-sidebar-foreground/85 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
        collapsed && "md:justify-center md:px-0"
      )}
    >
      {unlocked ? (
        <LockKeyholeOpen className="size-[18px] shrink-0 text-emerald-500" />
      ) : (
        <LockKeyhole className={cn("size-[18px] shrink-0", vault.status === "none" ? "text-muted-foreground" : "text-amber-500")} />
      )}
      <span className={cn("flex-1 truncate text-left", collapsed && "md:hidden")}>{label}</span>
      {left !== null && (
        <span className={cn("text-xs tabular-nums text-muted-foreground", collapsed && "md:hidden")}>{left} min</span>
      )}
    </button>
  );
}
