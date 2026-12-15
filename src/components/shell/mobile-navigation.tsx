"use client";

import { ChevronRight, Ellipsis, LogOut, Plus } from "lucide-react";
import { useTheme } from "next-themes";
import { signOutAction } from "@/app/actions";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { AppLink } from "./app-link";
import { isActiveRoute, primaryNavigation, secondaryNavigation, themeOptions, type NavEntry } from "./navigation";

export function MobileNavigation({ pathname, email }: { pathname: string; email: string }) {
  const [home, cards, documents] = primaryNavigation;
  const moreActive = secondaryNavigation.some(({ href }) => isActiveRoute(pathname, href));
  const { theme, setTheme } = useTheme();

  return (
    <nav aria-label="Main navigation" className="mobile-dock md:hidden">
      <MobileTab entry={home} pathname={pathname} />
      <MobileTab entry={cards} pathname={pathname} />
      <AppLink
        href="/cards/new"
        aria-label="New card"
        aria-current={pathname === "/cards/new" ? "page" : undefined}
        className="mobile-tab font-semibold"
      >
        <span className="locker-primary grid h-9 w-12 place-items-center rounded-[13px]">
          <Plus className="size-[21px]" strokeWidth={2.35} />
        </span>
        <span>New</span>
      </AppLink>
      <MobileTab entry={documents} pathname={pathname} label="Files" />
      <Dialog>
        <DialogTrigger asChild>
          <button type="button" className={cn("mobile-tab", moreActive && "mobile-tab-active")} aria-current={moreActive ? "true" : undefined}>
            <span className="mobile-tab-icon"><Ellipsis className="size-[21px]" /></span>
            <span>More</span>
          </button>
        </DialogTrigger>
        <DialogContent className="mobile-sheet">
          <div className="px-2 pt-1 pr-12">
            <DialogTitle className="text-xl font-semibold tracking-tight">More</DialogTitle>
            <DialogDescription className="mt-1 truncate">{email}</DialogDescription>
          </div>
          <div className="divide-y overflow-hidden rounded-2xl border bg-card">
            {secondaryNavigation.map(({ href, label, icon: Icon }) => (
              <DialogClose key={href} asChild>
                <AppLink href={href} aria-current={pathname === href ? "page" : undefined}
                  className={cn("flex min-h-11 items-center gap-3 px-3 py-2.5 text-sm font-medium hover:bg-muted", pathname === href && "text-primary")}>
                  <Icon className="size-[18px] text-primary" />
                  {label}
                  <ChevronRight className="ml-auto size-4 text-muted-foreground" />
                </AppLink>
              </DialogClose>
            ))}
          </div>
          <fieldset>
            <legend className="mb-2 px-2 text-xs font-medium text-muted-foreground">Appearance</legend>
            <div className="grid grid-cols-3 gap-2">
              {themeOptions.map(({ value, label, icon: Icon }) => (
                <button key={value} type="button" aria-pressed={theme === value} onClick={() => setTheme(value)}
                  className="flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border bg-card px-1 text-sm text-muted-foreground transition-colors hover:bg-muted aria-pressed:border-primary/30 aria-pressed:bg-primary/10 aria-pressed:text-primary">
                  <Icon className="size-4 shrink-0" /> {label}
                </button>
              ))}
            </div>
          </fieldset>
          <button type="button" onClick={() => void signOutAction()}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
            <LogOut className="size-[18px]" /> Sign out
          </button>
        </DialogContent>
      </Dialog>
    </nav>
  );
}

function MobileTab({ entry: { href, label, icon: Icon }, pathname, label: shortLabel }: {
  entry: NavEntry;
  pathname: string;
  label?: string;
}) {
  const active = isActiveRoute(pathname, href);
  return (
    <AppLink href={href} aria-current={active ? "page" : undefined}
      className={cn("mobile-tab", active && "mobile-tab-active")}>
      <span className="mobile-tab-icon"><Icon className="size-[19px]" strokeWidth={active ? 2.3 : 1.8} /></span>
      <span>{shortLabel ?? label}</span>
    </AppLink>
  );
}
