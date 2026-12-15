"use client";

import { ArrowUpRight, Search } from "lucide-react";
import { useMounted } from "@/lib/use-mounted";
import { cn } from "@/lib/utils";
import { useAppSearch } from "./app-search-provider";

export function SearchShortcut({ className }: { className?: string }) {
  const mounted = useMounted();
  const isMac = mounted && /Mac|iPhone|iPad/.test(navigator.platform);

  return (
    <kbd aria-hidden="true" className={cn("rounded-md border border-current/15 px-1.5 py-0.5 font-mono text-[11px] whitespace-nowrap", className)}>
      {isMac ? "⌘ K" : "Ctrl K"}
    </kbd>
  );
}

export function HomeSearchHero() {
  const { open } = useAppSearch();

  return (
    <button type="button" onClick={open} className="vault-hero-search">
      <Search className="size-[19px] shrink-0 text-[#9aefcf]" />
      <span className="min-w-0 flex-1">Search your cards</span>
      <SearchShortcut className="hidden sm:inline-flex" />
      <ArrowUpRight className="size-4 shrink-0 sm:hidden" />
    </button>
  );
}
