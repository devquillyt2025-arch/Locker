"use client";

import Image from "next/image";
import { ArrowRight, ChevronRight, Layers3, LayoutGrid, Link2, Plus } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { AppLink } from "@/components/shell/app-link";
import { CARD_TYPE_META } from "@/lib/card-types";
import { CARD_TYPES } from "@/db/schema";
import { HomeSearchHero } from "@/components/search/home-search-hero";
import { TypeIcon } from "@/components/cards/card-tile";
import { PageContainer } from "@/components/shell/page-header";
import { useCards } from "@/components/cards/cards-store";
import { useMounted } from "@/lib/use-mounted";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

const quickTypes = [
  { type: "id_doc", label: "ID document" },
  { type: "bank", label: "Bank account" },
  { type: "insurance", label: "Insurance" },
  { type: "note", label: "Note" },
] as const;

export function HomeView() {
  const { cards } = useCards();
  const mounted = useMounted();
  const recent = cards.slice(0, 5);
  const linkCount = cards.reduce((count, card) => count + card.links.length, 0);
  const categoryCount = new Set(cards.map((card) => card.type)).size;
  const stats = [
    { label: "Cards", value: cards.length, icon: LayoutGrid, tone: "mint" },
    { label: "Linked files", value: linkCount, icon: Link2, tone: "blue" },
    { label: "Categories", value: categoryCount, icon: Layers3, tone: "purple" },
  ];

  return (
    <PageContainer className="space-y-6 lg:space-y-8">
      <section className="vault-hero" aria-labelledby="home-title">
        <div className="vault-hero-art" aria-hidden="true">
          <Image src="/locker-vault.webp" alt="" fill sizes="(max-width: 767px) 194px, 350px" priority />
        </div>
        <div className="vault-hero-copy">
          <h1 id="home-title">Your personal <span>vault.</span></h1>
          <p>Find your cards, accounts and details in one place.</p>
        </div>
        <HomeSearchHero />
      </section>

      <dl aria-label="Vault summary" className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
        {stats.map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="locker-surface flex min-w-0 flex-col items-start gap-2.5 px-3 py-3 sm:flex-row sm:items-center sm:gap-3.5 sm:px-4 sm:py-4">
            <span className="locker-stat-icon grid size-8 shrink-0 place-items-center rounded-[10px] sm:size-10 sm:rounded-xl" data-tone={tone}>
              <Icon className="size-4 sm:size-[19px]" aria-hidden="true" />
            </span>
            <div className="flex min-w-0 flex-col-reverse">
              <dt className="text-xs leading-snug font-medium text-muted-foreground sm:text-sm">{label}</dt>
              <dd className="text-xl leading-tight font-semibold tracking-tight tabular-nums sm:text-[26px]">{value}</dd>
            </div>
          </div>
        ))}
      </dl>

      <section aria-labelledby="quick-add-title">
        <div className="mb-2 flex items-center justify-between gap-2 sm:mb-3">
          <h2 id="quick-add-title" className="text-lg font-semibold tracking-tight sm:text-xl">Quick add</h2>
          <CardTypePicker />
        </div>
        <div className="grid grid-cols-4 gap-2.5 sm:gap-3.5">
          {quickTypes.map(({ type, label }) => (
            <AppLink key={type} href={`/cards/new?type=${type}`} className="locker-surface locker-press group flex min-w-0 flex-col items-start gap-2 px-2.5 py-3 sm:flex-row sm:items-center sm:gap-3 sm:px-4 sm:py-3.5">
              <TypeIcon type={type} className="size-8 rounded-[10px] [&_svg]:size-4 sm:size-10 sm:rounded-xl sm:[&_svg]:size-5" />
              <span className="min-w-0 text-xs leading-tight font-medium sm:text-sm">{label}</span>
              <ChevronRight className="ml-auto hidden size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary lg:block" />
            </AppLink>
          ))}
        </div>
      </section>

      <section aria-labelledby="recent-title">
        <div className="mb-2 flex items-center justify-between gap-2 sm:mb-3">
          <h2 id="recent-title" className="text-lg font-semibold tracking-tight sm:text-xl">Recently updated</h2>
          {recent.length > 0 && (
            <AppLink href="/recents" className="locker-text-action">View activity <ArrowRight className="size-4" /></AppLink>
          )}
        </div>
        {recent.length > 0 ? (
          <ul className="locker-surface divide-y">
            {recent.map((card) => (
              <li key={card.id}>
                <AppLink href={`/cards/${card.id}`} className="group flex min-h-[66px] items-center gap-3 px-3 py-2.5 transition-colors hover:bg-accent/65 focus-visible:outline-offset-[-3px] first:rounded-[inherit] sm:gap-4 sm:px-4">
                  <TypeIcon type={card.type} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold transition-colors group-hover:text-primary sm:text-base">{card.title}</p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">{CARD_TYPE_META[card.type].label}</p>
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {mounted && formatDistanceToNow(card.updatedAt, { addSuffix: true })}
                  </span>
                  <ChevronRight className="hidden size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary min-[360px]:block" />
                </AppLink>
              </li>
            ))}
          </ul>
        ) : (
          <div className="locker-surface flex items-center gap-3 px-4 py-4 sm:px-5">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/12 text-primary">
              <LayoutGrid className="size-5" aria-hidden="true" />
            </span>
            <p className="min-w-0 flex-1 text-sm text-muted-foreground">Your updated cards will appear here.</p>
            <AppLink href="/cards/new" className="locker-text-action shrink-0">
              <Plus className="size-4" /> New card
            </AppLink>
          </div>
        )}
      </section>
    </PageContainer>
  );
}

function CardTypePicker() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" className="locker-text-action">
          All types <ChevronRight className="size-4" />
        </button>
      </DialogTrigger>
      <DialogContent className="mobile-sheet sm:max-w-lg">
        <div className="pr-12">
          <DialogTitle className="text-xl font-semibold tracking-tight">New card</DialogTitle>
          <DialogDescription className="mt-1">Choose a card type to get started.</DialogDescription>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {CARD_TYPES.map((type) => (
            <DialogClose key={type} asChild>
              <AppLink href={`/cards/new?type=${type}`} className="flex min-h-12 min-w-0 items-center gap-2 rounded-xl border bg-card p-2 text-sm font-medium transition-colors hover:border-primary/30 hover:bg-accent">
                <TypeIcon type={type} className="size-8 rounded-lg [&_svg]:size-4" />
                <span className="min-w-0 break-words">{CARD_TYPE_META[type].label}</span>
              </AppLink>
            </DialogClose>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
