"use client";

import { usePresence } from "@/app/lib/use-presence";
import { StatusDot } from "./admin/users/StatusDot";

export function OnlineBadge() {
  const { count, isLoading } = usePresence();
  return (
    <div
      className="px-3 py-2 rounded-xl border border-line bg-surface text-xs text-zinc-400 flex items-center gap-2"
      title="Users with an active sync connection right now"
    >
      <StatusDot size={6} animate={!isLoading && count > 0} />
      <span className="tabular-nums">{isLoading ? "…" : count}</span>
      <span className="text-zinc-600">online now</span>
    </div>
  );
}
