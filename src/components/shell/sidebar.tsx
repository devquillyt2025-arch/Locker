"use client";

import { Check, ChevronsUpDown, LogOut, PanelLeftClose, PanelLeftOpen, Plus } from "lucide-react";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { signOutAction } from "@/app/actions";
import { useCards } from "@/components/cards/cards-store";
import { useDocs } from "@/components/docs/docs-store";
import { useTrash } from "@/components/trash/trash-store";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { AppLink } from "./app-link";
import { LockerMark } from "./locker-mark";
import { isActiveRoute, primaryNavigation, secondaryNavigation, themeOptions, type NavEntry } from "./navigation";

export function Sidebar({
  email,
  collapsed,
  onToggleCollapsed,
}: {
  email: string;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}) {
  const { cards } = useCards();
  const docs = useDocs();
  const trash = useTrash();
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const counts: Record<string, number | undefined> = {
    "/cards": cards.length,
    "/documents": docs.available ? docs.files.length : undefined,
    "/trash": trash.cards.length + trash.docs.length || undefined,
  };

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className={cn("flex h-[76px] shrink-0 items-center gap-2 px-4", collapsed && "justify-center px-0")}>
        {!collapsed && (
          <AppLink href="/" className="flex min-h-11 items-center gap-2.5 rounded-xl pl-1 pr-2">
            <LockerMark />
            <span className="text-xl font-semibold tracking-[-0.06em]">Locker</span>
          </AppLink>
        )}
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className={cn("ml-auto grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground", collapsed && "ml-0")}
        >
          {collapsed ? <PanelLeftOpen className="size-[18px]" /> : <PanelLeftClose className="size-[18px]" />}
        </button>
      </div>

      <div className={cn("min-h-0 flex-1 overflow-y-auto px-3.5 pt-2 pb-4", collapsed && "px-2.5")}>
        <AppLink
          href="/cards/new"
          aria-label="New card"
          title="New card"
          aria-current={pathname === "/cards/new" ? "page" : undefined}
          className={cn("locker-primary flex h-11 items-center gap-2.5 rounded-xl px-3.5 text-sm font-semibold", collapsed && "justify-center px-0")}
        >
          <Plus className="size-[19px] shrink-0" />
          {!collapsed && <span>New card</span>}
        </AppLink>

        <nav aria-label="Workspace" className="mt-7 space-y-1">
          {!collapsed && <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">Workspace</p>}
          {primaryNavigation.map((entry) => (
            <SidebarLink key={entry.href} entry={entry} pathname={pathname} collapsed={collapsed} count={counts[entry.href]} />
          ))}
        </nav>
        <nav aria-label="Manage vault" className="mt-6 space-y-1">
          {!collapsed && <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">Manage</p>}
          {secondaryNavigation.map((entry) => (
            <SidebarLink key={entry.href} entry={entry} pathname={pathname} collapsed={collapsed} count={counts[entry.href]} />
          ))}
        </nav>
      </div>

      <div className={cn("shrink-0 border-t border-sidebar-border p-3.5", collapsed && "p-2.5")}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Account and appearance"
              className={cn("flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-transparent p-1.5 text-left transition-colors hover:border-sidebar-border hover:bg-sidebar-accent", collapsed && "justify-center")}
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/14 text-sm font-semibold text-primary" aria-hidden="true">
                {(email[0] ?? "?").toUpperCase()}
              </span>
              {!collapsed && (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">Personal vault</span>
                    <span className="block truncate text-xs text-muted-foreground">{email}</span>
                  </span>
                  <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
                </>
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="w-60">
            <DropdownMenuLabel className="truncate font-normal text-muted-foreground">{email}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {themeOptions.map(({ value, label, icon: Icon }) => (
              <DropdownMenuItem key={value} onSelect={() => setTheme(value)}>
                <Icon /> {label} {theme === value && <Check className="ml-auto text-primary" />}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void signOutAction()}>
              <LogOut /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

function SidebarLink({
  entry: { href, icon: Icon, label },
  pathname,
  collapsed,
  count,
}: {
  entry: NavEntry;
  pathname: string;
  collapsed: boolean;
  count?: number;
}) {
  const active = isActiveRoute(pathname, href);
  return (
    <AppLink
      href={href}
      title={label}
      aria-label={collapsed ? label : undefined}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-10 items-center gap-3 rounded-xl border border-transparent px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground",
        collapsed && "justify-center px-0",
        active && "border-primary/15 bg-primary/10 text-primary hover:bg-primary/13 hover:text-primary",
      )}
    >
      <Icon className="size-[18px] shrink-0" />
      {!collapsed && <span className="flex-1 truncate">{label}</span>}
      {!collapsed && count !== undefined && <span className="text-xs tabular-nums text-muted-foreground">{count}</span>}
    </AppLink>
  );
}
