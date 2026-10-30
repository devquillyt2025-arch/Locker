"use client";

import * as React from "react";
import { Loader2, Lock, LockOpen } from "lucide-react";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCards } from "@/components/cards/cards-store";
import { useVault } from "@/components/vault/vault-store";
import { CARD_TYPES, type CardType } from "@/db/schema";
import { CARD_TYPE_META } from "@/lib/card-types";
import { SUGGESTED_KEYS, suggestsSecret } from "@/lib/fact-keys";
import { addInfoAction } from "@/app/info-actions";

const NEW = "__new__";

// "Add info": one detail, onto an existing card or a new one. A secret is
// encrypted here, in the browser, before it is sent.
export function AddInfoDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { cards } = useCards();
  const vault = useVault();
  const sorted = React.useMemo(() => [...cards].sort((a, b) => a.title.localeCompare(b.title)), [cards]);

  const [subject, setSubject] = React.useState<string>("");
  const [newTitle, setNewTitle] = React.useState("");
  const [newType, setNewType] = React.useState<CardType>("note");
  const [key, setKey] = React.useState("");
  const [value, setValue] = React.useState("");
  const [secret, setSecret] = React.useState(false);
  const [secretTouched, setSecretTouched] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setSubject("");
    setNewTitle("");
    setNewType("note");
    setKey("");
    setValue("");
    setSecret(false);
    setSecretTouched(false);
    setError(null);
  }, [open]);

  // Card numbers, CVVs, ID and account numbers default to secret.
  React.useEffect(() => {
    if (!secretTouched) setSecret(suggestsSecret(key));
  }, [key, secretTouched]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    if (!subject) return setError("Pick where this detail belongs.");
    if (subject === NEW && !newTitle.trim()) return setError("Give the new card a name.");
    if (!key.trim()) return setError("Enter a name for the detail, e.g. IFSC.");
    if (!value.trim()) return setError("Enter a value.");

    setBusy(true);
    try {
      let field = { key: key.trim(), value: value.trim(), isSecret: false, iv: null as string | null, masked: null as string | null };
      if (secret) {
        if (!(await vault.requestUnlock())) return;
        const sealed = await vault.seal(value.trim());
        field = { key: key.trim(), value: sealed.value, isSecret: true, iv: sealed.iv, masked: sealed.masked };
      }
      const result = await addInfoAction(
        subject === NEW ? { newCard: { title: newTitle.trim(), type: newType } } : { cardId: subject },
        field
      );
      if (!result.ok) return setError(result.error);
      toast.success(result.message);
      onOpenChange(false);
    } catch {
      setError("Couldn't save. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={save} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Add info</DialogTitle>
            <DialogDescription>One detail — like an IFSC, a card number or a policy number.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-2">
            <Label htmlFor="info-subject">Belongs to</Label>
            <Select value={subject} onValueChange={setSubject}>
              <SelectTrigger id="info-subject" className="w-full">
                <SelectValue placeholder="Choose a card…" />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                <SelectItem value={NEW}>+ New card…</SelectItem>
                {sorted.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {subject === NEW && (
            <div className="grid grid-cols-[minmax(0,1fr)_10rem] gap-2">
              <div className="grid gap-2">
                <Label htmlFor="info-new-title">New card name</Label>
                <Input id="info-new-title" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="e.g. HDFC Debit Card" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="info-new-type">Type</Label>
                <Select value={newType} onValueChange={(v) => setNewType(v as CardType)}>
                  <SelectTrigger id="info-new-type" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CARD_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {CARD_TYPE_META[t].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          <div className="grid gap-2">
            <Label htmlFor="info-key">Detail</Label>
            <Input id="info-key" list="info-key-suggestions" value={key} onChange={(e) => setKey(e.target.value)} placeholder="e.g. IFSC, Card number, CVV" />
            <datalist id="info-key-suggestions">
              {SUGGESTED_KEYS.map((k) => (
                <option key={k} value={k} />
              ))}
            </datalist>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="info-value">Value</Label>
            <div className="flex gap-2">
              <Input
                id="info-value"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                className="font-mono"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                title={secret ? "Secret — encrypted before saving" : "Not secret"}
                onClick={() => {
                  setSecretTouched(true);
                  setSecret(!secret);
                }}
              >
                {secret ? <Lock className="text-amber-500" /> : <LockOpen className="text-muted-foreground" />}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {secret
                ? "Secret: encrypted in this browser with your passphrase before it is saved."
                : "Not secret: saved as plain text and searchable."}
            </p>
          </div>

          {error && (
            <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy && <Loader2 className="animate-spin" />}
              {busy ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
