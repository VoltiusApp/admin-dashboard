import {
  AtSign,
  Building2,
  History,
  LayoutDashboard,
  MailWarning,
  Server,
  SlidersHorizontal,
  SquareTerminal,
  TrendingDown,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { ServerMeta } from "@/app/lib/admin-client";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

/** The pages of the dashboard, shared by the sidebar and the command palette. */
export function navItems(meta: Pick<ServerMeta, "handles_from_email">): NavItem[] {
  const items: NavItem[] = [
    { href: "/admin", label: "Overview", icon: LayoutDashboard },
    { href: "/admin/users", label: "Users", icon: Users },
    { href: "/admin/teams", label: "Teams", icon: Building2 },
    { href: "/admin/terminals", label: "Terminals", icon: SquareTerminal },
    { href: "/admin/churn", label: "Churn", icon: TrendingDown },
    { href: "/admin/audit", label: "Audit log", icon: History },
    { href: "/admin/email", label: "Email", icon: MailWarning },
    { href: "/admin/system", label: "System", icon: Server },
    { href: "/admin/settings", label: "Settings", icon: SlidersHorizontal },
  ];
  if (meta.handles_from_email) {
    items.push({ href: "/admin/handles", label: "Handles", icon: AtSign });
  }
  return items;
}

/** `/admin` only matches itself; every other entry also owns its sub-pages. */
export function isActive(href: string, pathname: string | null): boolean {
  if (!pathname) return false;
  return href === "/admin" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

/** The sidebar's search button opens the palette through this event. */
export const OPEN_PALETTE_EVENT = "admin:open-palette";
