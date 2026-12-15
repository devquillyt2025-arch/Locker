import {
  BookUser, ChartNoAxesCombined, FolderOpen, History, House, LayoutGrid, Monitor, Moon, Network, Sun, Trash2,
  type LucideIcon,
} from "lucide-react";

export type NavEntry = { href: string; label: string; icon: LucideIcon };

export const primaryNavigation: NavEntry[] = [
  { href: "/", label: "Home", icon: House },
  { href: "/cards", label: "Cards", icon: LayoutGrid },
  { href: "/documents", label: "Documents", icon: FolderOpen },
];

export const secondaryNavigation: NavEntry[] = [
  { href: "/info", label: "Info", icon: BookUser },
  { href: "/recents", label: "Recents", icon: History },
  { href: "/structure", label: "Structure", icon: Network },
  { href: "/reports", label: "Reports", icon: ChartNoAxesCombined },
  { href: "/trash", label: "Trash", icon: Trash2 },
];

export const themeOptions = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const;

export function isActiveRoute(pathname: string, href: string) {
  return pathname === href || (href === "/cards" && pathname.startsWith("/cards/") && pathname !== "/cards/new");
}

export function pageLabel(pathname: string) {
  if (pathname === "/cards/new") return "New card";
  if (pathname.endsWith("/edit")) return "Edit card";
  if (pathname.startsWith("/cards/")) return "Card details";
  return [...primaryNavigation, ...secondaryNavigation].find(({ href }) => pathname === href)?.label ?? "Locker";
}
