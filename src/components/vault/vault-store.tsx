"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  createVault,
  decryptText,
  encryptText,
  maskHint,
  openVault,
  type VaultParams,
} from "@/lib/vault-crypto";
import { changePassphraseAction, encryptedFieldsAction } from "@/app/vault-actions";
import { VaultDialog, type VaultDialogMode } from "./vault-dialog";

// The vault for secret fields, on the client. The AES key lives ONLY in this
// component's memory (a non-extractable CryptoKey): never in storage, never
// sent anywhere. A reload, sign-out or 5 idle minutes drop it, and the next
// secret you open asks for the passphrase again.

export const IDLE_LOCK_MS = 5 * 60_000;

export type VaultStatus = "none" | "locked" | "unlocked";

export type SealedField = { value: string; isSecret: boolean; iv: string | null };
export type SealedValue = { iv: string; value: string; masked: string | null };

type VaultContextValue = {
  status: VaultStatus;
  /** When an unlocked vault will lock itself (ms epoch), else null. */
  locksAt: number | null;
  /** Secrets read from the documents, waiting on this computer to be encrypted. */
  pendingSecrets: number;
  /** Opens the unlock (or first-time set-up) dialog; true once unlocked. */
  requestUnlock: () => Promise<boolean>;
  lock: () => void;
  /** Plaintext of a field (unlocks first if needed); null if the user cancels. */
  reveal: (field: SealedField) => Promise<string | null>;
  /** Encrypts with the open key. Call only while unlocked. */
  seal: (text: string) => Promise<SealedValue>;
  openDialog: (mode: VaultDialogMode) => void;
};

const VaultContext = React.createContext<VaultContextValue | null>(null);

export function useVault() {
  const ctx = React.useContext(VaultContext);
  if (!ctx) throw new Error("useVault must be used within VaultProvider");
  return ctx;
}

const idOf = (p: VaultParams | null) => (p ? `${p.salt}:${p.checkValue}` : null);

export function VaultProvider({
  params: serverParams,
  pendingSecrets,
  children,
}: {
  params: VaultParams | null;
  pendingSecrets: number;
  children: React.ReactNode;
}) {
  const router = useRouter();
  // Params just created or rotated here, used until the refreshed layout
  // hands the same ones back from the server.
  const [localParams, setLocalParams] = React.useState<VaultParams | null>(null);
  const params = localParams ?? serverParams;
  React.useEffect(() => {
    if (localParams && idOf(localParams) === idOf(serverParams)) setLocalParams(null);
  }, [localParams, serverParams]);

  // keyRef is what crypto uses (updated synchronously on unlock/lock);
  // keyFor mirrors it into state so the UI re-renders.
  const keyRef = React.useRef<CryptoKey | null>(null);
  const [keyFor, setKeyFor] = React.useState<string | null>(null);
  const [lastActive, setLastActive] = React.useState(0);
  const [dialog, setDialog] = React.useState<VaultDialogMode | null>(null);
  const waiters = React.useRef<((ok: boolean) => void)[]>([]);
  const plainCache = React.useRef(new Map<string, string>());

  const status: VaultStatus = !params ? "none" : keyFor !== null && keyFor === idOf(params) ? "unlocked" : "locked";

  const lock = React.useCallback(() => {
    keyRef.current = null;
    plainCache.current.clear();
    setKeyFor(null);
  }, []);

  // The vault was reset or replaced (e.g. on another device): the key we hold is stale.
  React.useEffect(() => {
    if (keyFor !== null && keyFor !== idOf(params)) lock();
  }, [keyFor, params, lock]);

  // Idle auto-lock: any key press or click while unlocked counts as activity.
  React.useEffect(() => {
    if (status !== "unlocked") return;
    let last = Date.now();
    setLastActive(last);
    const bump = () => {
      const now = Date.now();
      if (now - last > 5_000) setLastActive(now); // re-render at most every 5 s
      last = now;
    };
    const tick = window.setInterval(() => {
      if (Date.now() - last >= IDLE_LOCK_MS) {
        lock();
        toast("Secrets locked", { description: "Locked after 5 minutes without activity." });
      }
    }, 1_000);
    window.addEventListener("pointerdown", bump, true);
    window.addEventListener("keydown", bump, true);
    return () => {
      window.clearInterval(tick);
      window.removeEventListener("pointerdown", bump, true);
      window.removeEventListener("keydown", bump, true);
    };
  }, [status, lock]);

  const settle = React.useCallback((ok: boolean) => {
    for (const resolve of waiters.current.splice(0)) resolve(ok);
  }, []);

  const requestUnlock = React.useCallback(() => {
    if (keyRef.current) return Promise.resolve(true);
    return new Promise<boolean>((resolve) => {
      waiters.current.push(resolve);
      setDialog(params ? "unlock" : "setup");
    });
  }, [params]);

  const reveal = React.useCallback(
    async (field: SealedField) => {
      if (!field.isSecret || !field.iv) return field.value; // plain (or empty) value
      if (!(await requestUnlock())) return null;
      const k = keyRef.current;
      if (!k) return null;
      const cached = plainCache.current.get(field.iv);
      if (cached !== undefined) return cached;
      const plain = await decryptText(k, field.iv, field.value);
      plainCache.current.set(field.iv, plain);
      return plain;
    },
    [requestUnlock]
  );

  const seal = React.useCallback(async (text: string): Promise<SealedValue> => {
    const k = keyRef.current;
    if (!k) throw new Error("The vault is locked");
    const sealed = await encryptText(k, text);
    plainCache.current.set(sealed.iv, text);
    return { ...sealed, masked: maskHint(text) };
  }, []);

  // ---- dialog outcomes
  const onUnlocked = React.useCallback(
    (k: CryptoKey, forParams: VaultParams) => {
      keyRef.current = k;
      setKeyFor(idOf(forParams));
      setLastActive(Date.now());
      setDialog(null);
      settle(true);
    },
    [settle]
  );

  const unlockWith = React.useCallback(
    async (passphrase: string) => {
      if (!params) return false;
      const k = await openVault(params, passphrase);
      if (!k) return false;
      onUnlocked(k, params);
      return true;
    },
    [params, onUnlocked]
  );

  const onCreated = React.useCallback(
    (k: CryptoKey, created: VaultParams) => {
      setLocalParams(created);
      onUnlocked(k, created);
      router.refresh();
    },
    [onUnlocked, router]
  );

  const changePassphrase = React.useCallback(
    async (next: string): Promise<string | null> => {
      const k = keyRef.current;
      if (!k) return "Unlock first.";
      const current = await encryptedFieldsAction();
      const fresh = await createVault(next);
      const updates = [];
      for (const f of current) {
        const plain = await decryptText(k, f.iv, f.value);
        updates.push({ id: f.id, ...(await encryptText(fresh.key, plain)), masked: maskHint(plain) });
      }
      const result = await changePassphraseAction(fresh.params, updates);
      if (!result.ok) return result.error;
      plainCache.current.clear();
      setLocalParams(fresh.params);
      onUnlocked(fresh.key, fresh.params);
      toast.success(result.message ?? "Passphrase changed");
      router.refresh();
      return null;
    },
    [onUnlocked, router]
  );

  const onReset = React.useCallback(() => {
    setLocalParams(null);
    lock();
    router.refresh();
  }, [lock, router]);

  const value = React.useMemo<VaultContextValue>(
    () => ({
      status,
      locksAt: status === "unlocked" && lastActive ? lastActive + IDLE_LOCK_MS : null,
      pendingSecrets,
      requestUnlock,
      lock,
      reveal,
      seal,
      openDialog: setDialog,
    }),
    [status, lastActive, pendingSecrets, requestUnlock, lock, reveal, seal]
  );

  return (
    <VaultContext.Provider value={value}>
      {children}
      <VaultDialog
        mode={dialog}
        onModeChange={setDialog}
        onClose={() => {
          setDialog(null);
          settle(false);
        }}
        onUnlock={unlockWith}
        onCreated={onCreated}
        onChangePassphrase={changePassphrase}
        onReset={onReset}
      />
    </VaultContext.Provider>
  );
}
