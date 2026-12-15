"use client";

import * as React from "react";
import { FileLock2, LockKeyhole, Pencil, Plus, Search, X } from "lucide-react";
import { AppLink as Link } from "@/components/shell/app-link";
import { PageContainer, PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCards } from "@/components/cards/cards-store";
import { FieldValue } from "@/components/cards/field-value";
import { TypeIcon } from "@/components/cards/card-tile";
import { PaymentCardFace } from "@/components/info/payment-card-face";
import { AddInfoDialog } from "@/components/info/add-info-dialog";
import { CARD_TYPES } from "@/db/schema";
import { CARD_TYPE_META } from "@/lib/card-types";
import { searchCards, searchFacts } from "@/lib/search";
import type { CardWithDetails } from "@/lib/cards";
import { cn } from "@/lib/utils";

type Field = CardWithDetails["fields"][number];

// A detail worth showing: one with a value.
const hasValue = (f: Field) => f.value !== "";

// Info: every detail from every card, without the documents. One place to
// look things up ("karnataka bank ifsc", "hdfc cvv") and copy them.
export function InfoView() {
  const { cards } = useCards();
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
    // The page fills the pane and never scrolls itself: the header, search box
    // and section links stay put, and only the details below the divider scroll.
    <PageContainer className="md:flex md:h-full md:flex-col md:pb-0 lg:pb-0">
      <div className="shrink-0 border-b pb-4">
        <PageHeader
          className="mb-4"
          title="Info"
          description="Just the facts — every detail from your cards, without the documents."
          actions={
            <Button onClick={() => setAdding(true)}>
              <Plus /> Add info
            </Button>
          }
        />

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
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
              aria-label="Clear search"
              className="absolute top-1/2 right-1 flex size-11 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        {!searching && sections.length > 0 && (
          // One row that scrolls sideways on a narrow screen, so the fixed part stays short.
          <nav aria-label="Sections" className="-mx-1 mt-4 flex items-center gap-2 overflow-x-auto px-1">
            {sections.map((s) => (
              <a
                key={s.type}
                href={`#info-${s.type}`}
                className="flex min-h-11 shrink-0 items-center gap-1 rounded-full border bg-card px-3 text-xs whitespace-nowrap text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:min-h-8"
              >
                {CARD_TYPE_META[s.type].plural} <span className="tabular-nums">{s.cards.length}</span>
              </a>
            ))}
            <span className="ml-auto shrink-0 pl-2 text-xs whitespace-nowrap text-muted-foreground">{factCount} details</span>
          </nav>
        )}
      </div>

      {/* Side padding + negative margin keep the cards' shadows from being clipped by overflow:auto. */}
      <div className="pt-5 md:-mx-2 md:min-h-0 md:flex-1 md:overflow-y-auto md:px-2 md:pb-6 lg:pb-8">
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
        )}
      </div>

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
