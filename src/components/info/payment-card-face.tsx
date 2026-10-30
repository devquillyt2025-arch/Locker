"use client";

import * as React from "react";
import { Check, Copy, Eye, EyeOff, Loader2, Pencil, Wifi } from "lucide-react";
import { toast } from "sonner";
import { AppLink as Link } from "@/components/shell/app-link";
import { FieldValue, lockedText } from "@/components/cards/field-value";
import { useVault } from "@/components/vault/vault-store";
import { conceptOf } from "@/lib/fact-keys";
import type { CardWithDetails } from "@/lib/cards";
import { cn } from "@/lib/utils";

type Field = CardWithDetails["fields"][number];

const byConcept = (fields: Field[], id: string) => fields.find((f) => conceptOf(f.key)?.id === id && f.value !== "");
const byKey = (fields: Field[], ...keys: string[]) =>
  fields.find((f) => keys.includes(f.key.trim().toLowerCase()) && f.value !== "");

/** "4111111111114417" → "4111 1111 1111 4417" (Amex-style 15 digits: 4-6-5). */
function groupCardNumber(n: string) {
  const d = n.replace(/\D/g, "");
  if (d.length === 15) return `${d.slice(0, 4)} ${d.slice(4, 10)} ${d.slice(10)}`;
  return d.replace(/(.{4})/g, "$1 ").trim() || n;
}

// A payment card drawn like the real one, for paying online without it in hand.
// Number and CVV stay masked until revealed (which asks for the passphrase).
export function PaymentCardFace({ card }: { card: CardWithDetails }) {
  const vault = useVault();
  const number = byConcept(card.fields, "card_number");
  const cvv = byConcept(card.fields, "cvv");
  const expiry = byConcept(card.fields, "expiry");
  const name = byConcept(card.fields, "name_on_card");
  const bank = byKey(card.fields, "bank", "issuer");
  const network = byKey(card.fields, "network", "card network");
  const kind = byKey(card.fields, "card type", "type");
  // Before the full number is added, only its last digits may be known (e.g. from a credit report).
  const last4 = number ? undefined : byKey(card.fields, "last 4 digits");
  const shown = new Set([number, cvv, expiry, name, bank, network, kind, last4].filter(Boolean).map((f) => f!.id));
  const others = card.fields.filter((f) => !shown.has(f.id) && f.value !== "");

  const [plain, setPlain] = React.useState<Record<string, string> | null>(null);
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => {
    if (vault.status !== "unlocked") setPlain(null);
  }, [vault.status]);

  async function toggle() {
    if (plain) return setPlain(null);
    setBusy(true);
    try {
      const out: Record<string, string> = {};
      for (const f of [number, cvv].filter(Boolean) as Field[]) {
        const v = await vault.reveal(f);
        if (v === null) return;
        out[f.id] = v;
      }
      setPlain(out);
    } catch {
      toast.error("Couldn't decrypt this card.");
    } finally {
      setBusy(false);
    }
  }

  const text = (f: Field | undefined) => (f ? (f.isSecret ? plain?.[f.id] ?? null : f.value) : null);
  const numberText = number
    ? text(number) !== null
      ? groupCardNumber(text(number)!)
      : `•••• •••• ${lockedText(number)}`
    : last4
      ? `•••• •••• •••• ${last4.value}`
      : "No card number yet";

  return (
    <article data-subject={card.title} className="space-y-3">
      <div
        className={cn(
          "relative flex aspect-[1.586] max-w-md flex-col justify-between overflow-hidden rounded-2xl p-5 text-white shadow-md",
          "bg-gradient-to-br from-slate-800 via-slate-700 to-cyan-900"
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-base font-semibold tracking-wide">{bank?.value ?? card.title}</p>
            {kind && <p className="text-[11px] tracking-[0.2em] text-white/70 uppercase">{kind.value}</p>}
          </div>
          <Wifi className="size-5 rotate-90 text-white/60" />
        </div>

        <div className="flex items-center gap-2">
          <p className="min-w-0 flex-1 truncate font-mono text-lg tracking-widest sm:text-xl" data-card-number>
            {numberText}
          </p>
          {number && <CopyChip label="card number" get={async () => text(number) ?? vault.reveal(number)} />}
        </div>

        <div className="flex items-end justify-between gap-4 text-xs">
          <div className="min-w-0">
            <p className="text-[10px] tracking-wider text-white/60 uppercase">Name</p>
            <p className="truncate font-medium uppercase">{name?.value ?? "—"}</p>
          </div>
          <div>
            <p className="text-[10px] tracking-wider text-white/60 uppercase">Expires</p>
            <div className="flex items-center gap-1">
              <p className="font-mono font-medium">{expiry?.value ?? "—"}</p>
              {expiry && <CopyChip label="expiry" get={async () => expiry.value} />}
            </div>
          </div>
          <div>
            <p className="text-[10px] tracking-wider text-white/60 uppercase">CVV</p>
            <div className="flex items-center gap-1">
              <p className="font-mono font-medium" data-cvv>{cvv ? text(cvv) ?? "•••" : "—"}</p>
              {cvv && <CopyChip label="CVV" get={async () => text(cvv) ?? vault.reveal(cvv)} />}
            </div>
          </div>
          {network && <p className="self-end text-sm font-semibold italic">{network.value}</p>}
        </div>
      </div>

      <div className="flex max-w-md items-center gap-2">
        {(number?.isSecret || cvv?.isSecret) && (
          <button
            type="button"
            onClick={toggle}
            className="inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-xs hover:bg-muted"
          >
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : plain ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
            {plain ? "Hide" : "Reveal"}
          </button>
        )}
        <Link href={`/cards/${card.id}`} className="min-w-0 flex-1 truncate text-xs text-muted-foreground hover:underline">
          {card.title}
        </Link>
        <Link
          href={`/cards/${card.id}/edit`}
          title={`Edit ${card.title}`}
          className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <Pencil className="size-3.5" />
        </Link>
      </div>

      {others.length > 0 && (
        <dl className="max-w-md divide-y rounded-xl border bg-card">
          {others.map((f) => (
            <div key={f.id} className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)] items-center gap-3 px-3 py-1.5">
              <dt className="truncate text-xs text-muted-foreground">{f.key}</dt>
              <dd className="min-w-0">
                <FieldValue field={f} wrap />
              </dd>
            </div>
          ))}
        </dl>
      )}
    </article>
  );
}

function CopyChip({ label, get }: { label: string; get: () => Promise<string | null> }) {
  const [done, setDone] = React.useState(false);
  async function copy() {
    try {
      const v = await get();
      if (v === null) return;
      await navigator.clipboard.writeText(label === "card number" ? v.replace(/\s/g, "") : v);
      setDone(true);
      toast.success(`Copied ${label}`);
      setTimeout(() => setDone(false), 1500);
    } catch {
      toast.error("Couldn't copy");
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      title={`Copy ${label}`}
      className="flex size-6 shrink-0 items-center justify-center rounded-md text-white/70 hover:bg-white/15 hover:text-white"
    >
      {done ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
    </button>
  );
}
