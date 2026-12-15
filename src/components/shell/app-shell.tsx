"use client";

import * as React from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { GlobalSearch } from "@/components/search/global-search";
import { useAppSearch } from "@/components/search/app-search-provider";
import { SearchShortcut } from "@/components/search/home-search-hero";
import { AppLink } from "./app-link";
import { LockerMark } from "./locker-mark";
import { MobileNavigation } from "./mobile-navigation";
import { pageLabel } from "./navigation";
import { NavProgress } from "./nav-progress";
import { Sidebar } from "./sidebar";

const COOKIE = "locker_sidebar";

export function AppShell({
  email,
  defaultCollapsed,
  children,
}: {
  email: string;
  defaultCollapsed: boolean;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = React.useState(defaultCollapsed);
  const mainRef = React.useRef<HTMLElement>(null);
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const { open: openSearch, isOpen: searchOpen, setOpen: setSearchOpen, restoreFocus } = useAppSearch();

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${COOKIE}=${next ? "collapsed" : "expanded"}; path=/; max-age=31536000; samesite=lax`;
  }

  React.useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [pathname, search]);

  return (
    <div className="locker-shell flex h-dvh w-full overflow-hidden bg-background">
      <a href="#main-content" className="sr-only z-50 rounded-xl bg-primary px-4 py-3 font-medium text-primary-foreground focus:not-sr-only focus:absolute focus:top-2 focus:left-2">
        Skip to content
      </a>
      <NavProgress />
      <aside className={cn(
        "hidden shrink-0 border-r border-sidebar-border transition-[width] duration-200 motion-reduce:transition-none md:block",
        collapsed ? "w-[66px]" : "w-[214px] lg:w-[232px] xl:w-[248px]",
      )}>
        <Sidebar email={email} collapsed={collapsed} onToggleCollapsed={toggleCollapsed} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="locker-topbar">
          <AppLink href="/" className="flex min-h-11 items-center gap-2.5 rounded-xl md:hidden">
            <LockerMark className="size-8 rounded-[10px]" />
            <span className="text-[21px] font-semibold tracking-[-0.06em]">Locker</span>
          </AppLink>
          <nav aria-label="Current location" className="hidden items-center gap-2.5 text-sm md:flex">
            <AppLink href="/" className="rounded text-muted-foreground transition-colors hover:text-foreground">Locker</AppLink>
            <span aria-hidden="true" className="text-muted-foreground">/</span>
            <span aria-current="page" className="font-medium">{pageLabel(pathname)}</span>
          </nav>
          <button
            type="button"
            onClick={openSearch}
            aria-label="Search Locker"
            className="grid size-11 cursor-pointer place-items-center rounded-xl border bg-card text-muted-foreground transition-colors hover:border-primary/25 hover:text-foreground md:flex md:h-9 md:w-auto md:gap-2 md:pr-2 md:pl-3"
          >
            <Search className="size-[18px] md:size-4" />
            <span className="hidden text-sm md:inline">Search</span>
            <SearchShortcut className="ml-5 hidden md:inline-flex" />
          </button>
        </header>

        <main id="main-content" ref={mainRef} tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain outline-none">
          {children}
        </main>
        <MobileNavigation pathname={pathname} email={email} />
      </div>

      <GlobalSearch open={searchOpen} onOpenChange={setSearchOpen} restoreFocus={restoreFocus} />
    </div>
  );
}
