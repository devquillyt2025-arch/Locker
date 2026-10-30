"use client";

import * as React from "react";
import { KeyRound, Loader2, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { createVault, MIN_PASSPHRASE, type VaultParams } from "@/lib/vault-crypto";
import { resetVaultAction, setupVaultAction } from "@/app/vault-actions";

export type VaultDialogMode = "setup" | "unlock" | "change" | "reset";

const TITLES: Record<VaultDialogMode, string> = {
  setup: "Set a passphrase for secrets",
  unlock: "Unlock secrets",
  change: "Change passphrase",
  reset: "Forgot your passphrase?",
};

export function VaultDialog({
  mode,
  onModeChange,
  onClose,
  onUnlock,
  onCreated,
  onChangePassphrase,
  onReset,
}: {
  mode: VaultDialogMode | null;
  onModeChange: (mode: VaultDialogMode) => void;
  onClose: () => void;
  onUnlock: (passphrase: string) => Promise<boolean>;
  onCreated: (key: CryptoKey, params: VaultParams) => void;
  /** Resolves to an error message, or null on success. */
  onChangePassphrase: (next: string) => Promise<string | null>;
  onReset: () => void;
}) {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [first, setFirst] = React.useState("");
  const [second, setSecond] = React.useState("");
  const [understood, setUnderstood] = React.useState(false);
  const [erase, setErase] = React.useState("");

  // Fresh, empty inputs every time the dialog opens or switches mode.
  React.useEffect(() => {
    setBusy(false);
    setError(null);
    setFirst("");
    setSecond("");
    setUnderstood(false);
    setErase("");
  }, [mode]);

  const newPassphraseError = () => {
    if (first.length < MIN_PASSPHRASE) return `Use at least ${MIN_PASSPHRASE} characters.`;
    if (first !== second) return "The two passphrases don't match.";
    return null;
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !mode) return;
    setError(null);

    if (mode === "unlock") {
      setBusy(true);
      const ok = await onUnlock(first);
      setBusy(false);
      if (!ok) {
        setError("Wrong passphrase.");
        setFirst("");
      }
      return;
    }

    if (mode === "setup" || mode === "change") {
      const problem = newPassphraseError();
      if (problem) return setError(problem);
      if (mode === "setup" && !understood) return setError("Tick the box to confirm you understand.");
      setBusy(true);
      try {
        if (mode === "setup") {
          const { params, key } = await createVault(first);
          const result = await setupVaultAction(params);
          if (!result.ok) return setError(result.error);
          onCreated(key, params);
          toast.success("Passphrase set — secrets are unlocked");
        } else {
          const problemAfter = await onChangePassphrase(first);
          if (problemAfter) setError(problemAfter);
        }
      } catch {
        setError("Something went wrong. Nothing was changed — try again.");
      } finally {
        setBusy(false);
      }
      return;
    }

    if (mode === "reset") {
      setBusy(true);
      const result = await resetVaultAction(erase.trim());
      setBusy(false);
      if (!result.ok) return setError(result.error);
      toast.success(result.message ?? "Secrets erased");
      onReset();
      onModeChange("setup");
    }
  }

  return (
    <Dialog open={mode !== null} onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="sm:max-w-md">
        {mode && (
          <form onSubmit={submit} className="grid gap-4">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {mode === "reset" ? <ShieldAlert className="size-4 text-destructive" /> : <KeyRound className="size-4" />}
                {TITLES[mode]}
              </DialogTitle>
              <DialogDescription>
                {mode === "setup" &&
                  "It locks card numbers, CVVs, account and ID numbers in this browser before they are saved — the server and the database only ever see scrambled data."}
                {mode === "unlock" && "Secrets stay unlocked until you lock them, reload, or leave Locker idle for 5 minutes."}
                {mode === "change" && "Every secret is re-encrypted with the new passphrase. The old one stops working."}
                {mode === "reset" &&
                  "A passphrase can't be recovered — not by Locker, not by anyone. You can erase the encrypted values and start over: the field names stay, empty, ready to fill in again."}
              </DialogDescription>
            </DialogHeader>

            {mode === "unlock" && (
              <div className="grid gap-2">
                <Label htmlFor="vault-passphrase">Passphrase</Label>
                <Input
                  id="vault-passphrase"
                  type="password"
                  autoComplete="current-password"
                  autoFocus
                  value={first}
                  onChange={(e) => setFirst(e.target.value)}
                />
              </div>
            )}

            {(mode === "setup" || mode === "change") && (
              <>
                <div className="grid gap-2">
                  <Label htmlFor="vault-new">{mode === "change" ? "New passphrase" : "Passphrase"}</Label>
                  <Input
                    id="vault-new"
                    type="password"
                    autoComplete="new-password"
                    autoFocus
                    value={first}
                    onChange={(e) => setFirst(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    At least {MIN_PASSPHRASE} characters. A few unrelated words is strong and easy to remember. Use
                    something different from your login PIN.
                  </p>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="vault-confirm">Type it again</Label>
                  <Input
                    id="vault-confirm"
                    type="password"
                    autoComplete="new-password"
                    value={second}
                    onChange={(e) => setSecond(e.target.value)}
                  />
                </div>
                {mode === "setup" && (
                  <label className="flex items-start gap-2 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={understood}
                      onChange={(e) => setUnderstood(e.target.checked)}
                    />
                    I understand that if I forget this passphrase, my secrets can&apos;t be recovered.
                  </label>
                )}
              </>
            )}

            {mode === "reset" && (
              <div className="grid gap-2">
                <Label htmlFor="vault-erase">Type ERASE to erase every secret value</Label>
                <Input id="vault-erase" autoFocus value={erase} onChange={(e) => setErase(e.target.value)} />
              </div>
            )}

            {error && (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}

            <DialogFooter className="items-center gap-2 sm:justify-between">
              {mode === "unlock" ? (
                <button
                  type="button"
                  className="text-xs text-muted-foreground underline-offset-2 hover:underline"
                  onClick={() => onModeChange("reset")}
                >
                  Forgot it?
                </button>
              ) : (
                <span />
              )}
              <Button
                type="submit"
                disabled={busy || (mode === "reset" && erase.trim() !== "ERASE")}
                variant={mode === "reset" ? "destructive" : "default"}
              >
                {busy && <Loader2 className="animate-spin" />}
                {mode === "unlock" && (busy ? "Unlocking..." : "Unlock")}
                {mode === "setup" && (busy ? "Setting up..." : "Set passphrase")}
                {mode === "change" && (busy ? "Re-encrypting..." : "Change passphrase")}
                {mode === "reset" && (busy ? "Erasing..." : "Erase secrets")}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
