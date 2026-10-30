"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useVault, type SealedField } from "@/components/vault/vault-store";
import { cn } from "@/lib/utils";

type ShownField = SealedField & { key?: string; masked: string | null };

/** What a locked secret shows: its hint ("•••• 4417") or plain dots. */
export function lockedText(field: { masked: string | null }) {
  return field.masked ? `•••• ${field.masked.slice(2)}` : "••••••••";
}

// Secret values stay masked until revealed. Revealing or copying one asks for
// the vault passphrase if it's locked, and the value hides again when the
// vault locks.
export function FieldValue({ field, className, wrap }: { field: ShownField; className?: string; /** Let long values (addresses) wrap instead of truncating. */ wrap?: boolean }) {
  const vault = useVault();
  const [plain, setPlain] = useState<string | null>(field.isSecret ? null : field.value);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const empty = field.value === "";

  useEffect(() => {
    if (field.isSecret && vault.status !== "unlocked") setPlain(null);
  }, [field.isSecret, vault.status]);

  async function open(): Promise<string | null> {
    if (plain !== null) return plain;
    setBusy(true);
    try {
      return await vault.reveal(field);
    } catch {
      toast.error("Couldn't decrypt this value.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function toggle() {
    if (plain !== null) return setPlain(null);
    const value = await open();
    if (value !== null) setPlain(value);
  }

  async function copy() {
    const value = await open();
    if (value === null) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success(field.key ? `Copied ${field.key}` : "Copied to clipboard");
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Couldn't copy");
    }
  }

  return (
    <div className={cn("flex min-w-0 items-center gap-1", className)}>
      <span
        className={cn("min-w-0 flex-1 font-mono text-sm", wrap ? "break-words whitespace-pre-wrap" : "truncate")}
        data-secret={field.isSecret || undefined}
      >
        {empty ? (
          <span className="text-muted-foreground">—</span>
        ) : plain !== null ? (
          plain
        ) : (
          <span className="text-muted-foreground">{lockedText(field)}</span>
        )}
      </span>
      {field.isSecret && !empty && (
        <button
          type="button"
          onClick={toggle}
          title={plain !== null ? "Hide" : "Reveal"}
          className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          {busy ? <Loader2 className="size-3.5 animate-spin" /> : plain !== null ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
        </button>
      )}
      {!empty && (
        <button
          type="button"
          onClick={copy}
          title="Copy"
          className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          {copied ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
        </button>
      )}
    </div>
  );
}
