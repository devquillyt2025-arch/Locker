"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FileLock2, KeyRound, LockKeyhole, Pencil, Plus, Search, X } from "lucide-react";
import { AppLink as Link } from "@/components/shell/app-link";
import { PageContainer, PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCards } from "@/components/cards/cards-store";
import { FieldValue } from "@/components/cards/field-value";
import { TypeIcon } from "@/components/cards/card-tile";
import { PaymentCardFace } from "@/components/info/payment-card-face";
import { AddInfoDialog } from "@/components/info/add-info-dialog";
import { useVault } from "@/components/vault/vault-store";
import { CARD_TYPES } from "@/db/schema";
import { CARD_TYPE_META } from "@/lib/card-types";
import { searchCards, searchFacts } from "@/lib/search";
import { pendingSecretsAction, savePendingSecretsAction } from "@/app/info-actions";
import type { CardWithDetails } from "@/lib/cards";
import { cn } from "@/lib/utils";

type Field = CardWithDetails["fields"][number];

// A detail worth showing: a value, or a saved secret.
const hasValue = (f: Field) => f.value !== "";

// Info: every detail from every card, without the documents. One place to
// look things up ("karnataka bank ifsc", "hdfc cvv") and copy them.
export function InfoView() {
  const { cards } = useCards();
  const vault = useVault();
  const [query, setQuery] = React.useState("");
  const [adding, setAdding] = React.useState(false);
  const deferred = React.useDeferredValue(query);
  const searching = deferred.trim().length > 0;

  const withFacts = React.useMemo(() => cards.filter((c) => c.fields.some(hasValue)), [cards]);
  const sections = React.useMemo(
    () =>
      CARD_TYPES.map((type) => ({
        type,
        cards: withFacts.filter((c) => c.type === type).sort((a, b) => a.title.localeCompare(b.title)),
      })).filter((s) => s.cards.length > 0),
    [withFacts]
  );
  const answers = React.useMemo(() => (searching ? searchFacts(withFacts, deferred, 30) : []), [withFacts, deferred, searching]);
  const cardHits = React.useMemo(
    () => (searching && answers.length === 0 ? searchCards(withFacts, deferred, 8) : []),
    [withFacts, deferred, searching, answers.length]
  );
  const factCount = withFacts.reduce((n, c) => n + c.fields.filter(hasValue).length, 0);

  return (
    <PageContainer>
      <PageHeader
        title="Info"
        description="Just the facts — every detail from your cards, without the documents."
        actions={
          <>
            {vault.status === "unlocked" && (
              <Button variant="ghost" size="sm" onClick={() => vault.openDialog("change")}>
                <KeyRound /> Change passphrase
              </Button>
            )}
            <Button onClick={() => setAdding(true)}>
              <Plus /> Add info
            </Button>
          </>
        }
      />

      <PendingSecretsBanner />

      <div className="relative mb-6">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ask for a detail — e.g. karnataka bank ifsc, hdfc cvv, my pan"
          aria-label="Search details"
          className="h-12 rounded-xl pr-10 pl-10 text-base"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            title="Clear"
            className="absolute top-1/2 right-3 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {searching ? (
        <section aria-label="Answers" className="space-y-2">
          {answers.length > 0 ? (
            <ul className="divide-y rounded-2xl border bg-card">
              {answers.map(({ card, field }, i) => (
                <li
                  key={field.id}
                  data-answer={i === 0 ? "top" : undefined}
                  className={cn("grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] sm:items-center sm:gap-4", i === 0 && "bg-primary/5")}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <TypeIcon type={card.type} className="size-7 rounded-lg [&_svg]:size-3.5" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{field.key}</p>
                      <Link href={`/cards/${card.id}`} className="block truncate text-xs text-muted-foreground hover:underline">
                        {card.title}
                      </Link>
                    </div>
                  </div>
                  <FieldValue field={field} wrap className="pl-[2.375rem] sm:pl-0" />
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-2xl border border-dashed px-6 py-10 text-center text-sm text-muted-foreground">
              No detail matches “{deferred}”.
              {cardHits.length > 0 && (
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {cardHits.map(({ card }) => (
                    <Button key={card.id} variant="outline" size="sm" asChild>
                      <Link href={`/cards/${card.id}`}>{card.title}</Link>
                    </Button>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      ) : sections.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed px-6 py-16 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
            <FileLock2 className="size-5" />
          </span>
          <p className="mt-4 font-serif text-xl">No details yet</p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Add an IFSC, a card number or your PAN — anything you look up often.
          </p>
          <Button className="mt-5" onClick={() => setAdding(true)}>
            <Plus /> Add info
          </Button>
        </div>
      ) : (
        <>
          <nav aria-label="Sections" className="mb-6 flex flex-wrap gap-2">
            {sections.map((s) => (
              <a
                key={s.type}
                href={`#info-${s.type}`}
                className="rounded-full border px-3 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                {CARD_TYPE_META[s.type].plural} <span className="tabular-nums">{s.cards.length}</span>
              </a>
            ))}
            <span className="ml-auto self-center text-xs text-muted-foreground">{factCount} details</span>
          </nav>
          <div className="space-y-8">
            {sections.map((s) => (
              <section key={s.type} id={`info-${s.type}`} aria-labelledby={`info-${s.type}-h`} className="scroll-mt-6">
                <h2 id={`info-${s.type}-h`} className="mb-3 flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <TypeIcon type={s.type} className="size-6 rounded-md [&_svg]:size-3.5" /> {CARD_TYPE_META[s.type].plural}
                </h2>
                <div className={cn("grid gap-4", s.type === "payment_card" ? "md:grid-cols-2 2xl:grid-cols-3" : "lg:grid-cols-2")}>
                  {s.cards.map((card) =>
                    s.type === "payment_card" ? <PaymentCardFace key={card.id} card={card} /> : <SubjectBlock key={card.id} card={card} />
                  )}
                </div>
              </section>
            ))}
          </div>
        </>
      )}

      <AddInfoDialog open={adding} onOpenChange={setAdding} />
    </PageContainer>
  );
}

function SubjectBlock({ card }: { card: CardWithDetails }) {
  const facts = card.fields.filter(hasValue);
  return (
    <article className="rounded-2xl border bg-card shadow-xs" data-subject={card.title}>
      <header className="flex items-center gap-2 border-b px-4 py-2.5">
        <Link href={`/cards/${card.id}`} className="min-w-0 flex-1 truncate text-sm font-medium hover:underline">
          {card.title}
        </Link>
        <Link
          href={`/cards/${card.id}/edit`}
          title={`Edit ${card.title}`}
          className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <Pencil className="size-3.5" />
        </Link>
      </header>
      <dl className="divide-y">
        {facts.map((f) => (
          <div key={f.id} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] items-center gap-3 px-4 py-2 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)]">
            <dt className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
              <span className="break-words" title={f.key}>{f.key}</span>
              {f.isSecret && <LockKeyhole className="size-3 shrink-0 text-amber-500" aria-label="Secret" />}
            </dt>
            <dd className="min-w-0">
              <FieldValue field={f} wrap />
            </dd>
          </div>
        ))}
      </dl>
    </article>
  );
}

// Secrets read from the documents, waiting on this computer: one click encrypts
// them in this browser and saves only the ciphertext.
function PendingSecretsBanner() {
  const vault = useVault();
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  // Hidden as soon as a save succeeds, without waiting for the refreshed count.
  const [savedAt, setSavedAt] = React.useState<number | null>(null);
  if (vault.pendingSecrets === 0 || savedAt === vault.pendingSecrets) return null;

  async function save() {
    if (busy) return;
    setBusy(true);
    try {
      if (!(await vault.requestUnlock())) return;
      const items = await pendingSecretsAction();
      const sealed = [];
      for (const item of items) sealed.push({ id: item.id, ...(await vault.seal(item.value)) });
      const result = await savePendingSecretsAction(sealed);
      if (result.ok) {
        setSavedAt(vault.pendingSecrets);
        toast.success(result.message);
      } else {
        toast.error(result.error);
      }
      router.refresh();
    } catch {
      toast.error("Couldn't save them. Nothing was lost — try again.");
    } finally {
      setBusy(false);
    }
  }

  const n = vault.pendingSecrets;
  return (
    <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
      <LockKeyhole className="size-4 shrink-0 text-amber-500" />
      <p className="min-w-0 flex-1">
        <span className="font-medium">
          {n} secret detail{n === 1 ? "" : "s"} from your documents {n === 1 ? "is" : "are"} waiting.
        </span>{" "}
        <span className="text-muted-foreground">They are encrypted in this browser before they are saved.</span>
      </p>
      <Button size="sm" onClick={save} disabled={busy}>
        {busy
          ? "Saving..."
          : vault.status === "none"
            ? "Set passphrase & save"
            : vault.status === "locked"
              ? "Unlock & save"
              : "Encrypt & save"}
      </Button>
    </div>
  );
}
