"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Search } from "lucide-react";
import type { ServerMeta } from "@/app/lib/admin-client";
import { logoutAction } from "../(admin-public)/admin/login/actions";
import { Badge, Kbd } from "@/app/components/ui";
import { OnlineBadge } from "./OnlineBadge";
import { OPEN_PALETTE_EVENT, isActive, navItems } from "./nav";

export function Sidebar({ meta }: { meta: ServerMeta }) {
  const pathname = usePathname();
  const items = navItems(meta);

  return (
    <aside className="md:w-60 shrink-0 border-b md:border-b-0 md:border-r border-line bg-canvas/80 backdrop-blur-xl md:h-full flex flex-wrap md:flex-col md:flex-nowrap z-20">
      <div className="h-14 px-4 md:px-5 flex flex-1 md:flex-none items-center gap-2.5 md:border-b border-line shrink-0">
        <Image src="/logo.png" alt="" width={24} height={24} priority />
        <span className="text-white font-semibold text-sm">Voltius</span>
        <Badge tone="cyan">admin</Badge>
      </div>

      <nav className="order-last md:order-none w-full md:w-auto flex md:flex-col gap-1 px-2 pb-2 md:p-3 md:flex-1 overflow-x-auto md:overflow-visible">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event(OPEN_PALETTE_EVENT))}
          className="hidden md:flex items-center gap-2.5 px-3 py-2 mb-2 rounded-xl border border-line bg-surface text-sm text-zinc-500 hover:text-zinc-300 hover:border-zinc-700 transition-colors"
        >
          <Search className="size-4" aria-hidden />
          <span className="flex-1 text-left">Search</span>
          <Kbd>⌘K</Kbd>
        </button>
        {items.map(({ href, label, icon: Icon }) => {
          const active = isActive(href, pathname);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm whitespace-nowrap border transition-colors ${
                active
                  ? "border-cyan-500/20 bg-cyan-500/10 text-cyan-300"
                  : "border-transparent text-zinc-400 hover:text-white hover:bg-raised"
              }`}
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="p-2 md:p-3 md:border-t border-line flex md:flex-col gap-2 shrink-0">
        <div className="hidden md:block">
          <OnlineBadge />
        </div>
        {meta.self_hosted && (
          <p className="hidden md:block px-1 font-mono text-[11px] text-zinc-600">self-hosted server</p>
        )}
        <form action={logoutAction}>
          <button
            type="submit"
            aria-label="Sign out"
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-zinc-500 hover:text-white hover:bg-raised transition-colors"
          >
            <LogOut className="size-4" aria-hidden />
            <span className="hidden md:inline">Sign out</span>
          </button>
        </form>
      </div>
    </aside>
  );
}
