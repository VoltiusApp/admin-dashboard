"use client";

import { Command } from "cmdk";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  adminApi,
  downloadUsersCsv,
  type UserListRow,
} from "@/app/lib/admin-client";
import { usePresence } from "@/app/lib/use-presence";
import { StatusDot } from "./admin/users/StatusDot";
import { useMeta } from "@/app/lib/use-meta";
import { formatBytes, formatDate, trialStatus } from "@/app/lib/format";
import {
  Badge,
  CAPTION_CLASS,
  Eyebrow,
  Kbd,
  StaffBadge,
  TierBadge,
} from "@/app/components/ui";
import { navItems, OPEN_PALETTE_EVENT } from "./nav";

const RECENT_KEY = "admin:recent-users";
const RECENT_MAX = 6;

interface RecentUser {
  id: string;
  email: string;
  ts: number;
}

function loadRecent(): RecentUser[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RecentUser[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function pushRecent(u: { id: string; email: string }) {
  if (typeof window === "undefined") return;
  const existing = loadRecent().filter((r) => r.id !== u.id);
  const next = [{ id: u.id, email: u.email, ts: Date.now() }, ...existing].slice(
    0,
    RECENT_MAX
  );
  localStorage.setItem(RECENT_KEY, JSON.stringify(next));
}

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [activeValue, setActiveValue] = useState<string>("");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const qc = useQueryClient();
  const { onlineSet, count: onlineCount } = usePresence();
  const meta = useMeta();

  // Detect active user from URL (either /admin/users/[id] or /admin/users?u=<id>).
  const activeUserId = useMemo(() => {
    const m = pathname?.match(/^\/admin\/users\/([0-9a-f-]{36})$/);
    if (m) return m[1];
    return searchParams.get("u");
  }, [pathname, searchParams]);

  const activeUserQuery = useQuery({
    queryKey: ["user", activeUserId],
    queryFn: () => adminApi.users.get(activeUserId!),
    enabled: !!activeUserId,
    staleTime: 30_000,
  });

  // Recent users, read from localStorage each time the palette opens.
  const [recent, setRecent] = useState<RecentUser[]>([]);

  // Opening loads the recent list; closing clears the search. Done here, where
  // the palette opens and closes, rather than in an effect reacting to `open`.
  const openPalette = useCallback((next: boolean) => {
    setOpen(next);
    if (next) {
      setRecent(loadRecent());
    } else {
      setQuery("");
      setDebounced("");
      setActiveValue("");
    }
  }, []);

  // Global hotkey.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openPalette(!open);
      } else if (e.key === "Escape" && open) {
        openPalette(false);
      }
    }
    function onOpenRequest() {
      openPalette(true);
    }
    document.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_PALETTE_EVENT, onOpenRequest);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_PALETTE_EVENT, onOpenRequest);
    };
  }, [open, openPalette]);

  // Debounce search.
  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 150);
    return () => clearTimeout(t);
  }, [query]);

  // Async search.
  const searchQuery = useQuery({
    queryKey: ["palette-search", debounced],
    queryFn: () => adminApi.users.list({ search: debounced, limit: 8 }),
    enabled: open && debounced.length > 0,
    staleTime: 10_000,
  });

  // Track active user → push to recent when one is opened in the right pane.
  useEffect(() => {
    if (activeUserQuery.data) {
      pushRecent({
        id: activeUserQuery.data.id,
        email: activeUserQuery.data.email,
      });
    }
  }, [activeUserQuery.data]);

  // ─── Actions on the active user ─────────────────────────────────────────────
  const onAction = useCallback(() => openPalette(false), [openPalette]);

  const banMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      adminApi.users.ban(id, reason),
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["user", vars.id] });
      qc.invalidateQueries({ queryKey: ["users"] });
      toast.success("Banned");
    },
    onError: () => toast.error("Ban failed"),
  });
  const unbanMutation = useMutation({
    mutationFn: ({ id }: { id: string }) => adminApi.users.unban(id),
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["user", vars.id] });
      qc.invalidateQueries({ queryKey: ["users"] });
      toast.success("Unbanned");
    },
    onError: () => toast.error("Unban failed"),
  });
  const extendMutation = useMutation({
    mutationFn: ({ id, days }: { id: string; days: number }) =>
      adminApi.users.extendTrial(id, days),
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["user", vars.id] });
      qc.invalidateQueries({ queryKey: ["users"] });
      toast.success(`Extended trial +${vars.days}d`);
    },
    onError: () => toast.error("Extend failed"),
  });
  const deleteMutation = useMutation({
    mutationFn: ({ id }: { id: string }) => adminApi.users.delete(id),
    onSuccess: (result, vars) => {
      if (!result.ok) {
        toast.error(result.message ?? `Delete failed (${result.status})`);
        return;
      }
      qc.invalidateQueries({ queryKey: ["user", vars.id] });
      qc.invalidateQueries({ queryKey: ["users"] });
      toast.success("Deleted", {
        description: "7-day grace. Restore from the panel.",
      });
    },
    onError: () => toast.error("Delete failed"),
  });

  function openUser(id: string) {
    router.push(`/admin/users?u=${id}`);
    onAction();
  }
  function openUserFullDetail(id: string) {
    router.push(`/admin/users/${id}`);
    onAction();
  }

  if (!open) return null;

  const results = searchQuery.data?.users ?? [];
  const showingRecent = debounced.length === 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/60 backdrop-blur-sm"
      onClick={() => openPalette(false)}
    >
      <Command
        loop
        shouldFilter={false}
        value={activeValue}
        onValueChange={setActiveValue}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl bg-surface border border-line rounded-2xl shadow-2xl shadow-black/60 overflow-hidden grid grid-cols-1 md:grid-cols-[1fr_280px]"
      >
        {/* LEFT: input + list */}
        <div className="md:border-r border-line flex flex-col min-w-0">
          <div className="px-4 py-3.5 border-b border-line flex items-center gap-3">
            <span className="font-mono text-sm text-cyan-400">›</span>
            <Command.Input
              autoFocus
              value={query}
              onValueChange={setQuery}
              placeholder="Search users, jump to a page, run an action…"
              className="flex-1 bg-transparent text-sm text-white placeholder:text-zinc-600 focus:outline-none"
            />
            <Kbd>esc</Kbd>
          </div>

          <Command.List className="max-h-[60vh] overflow-y-auto py-2">
            {searchQuery.isFetching && debounced.length > 0 && (
              <div className="px-4 py-2 text-xs text-zinc-600">
                Searching…
              </div>
            )}

            {/* Context actions on active user */}
            {activeUserQuery.data && (
              <Command.Group
                heading={`Actions: ${activeUserQuery.data.email}${onlineSet.has(activeUserQuery.data.id) ? "  (online)" : ""}`}
                className="palette-group"
              >
                <CmdItem
                  value={`action-open-${activeUserQuery.data.id}`}
                  onSelect={() => openUserFullDetail(activeUserQuery.data!.id)}
                  hint="↵"
                  icon="→"
                >
                  Open full detail
                </CmdItem>
                {!activeUserQuery.data.is_banned ? (
                  <CmdItem
                    value={`action-ban-${activeUserQuery.data.id}`}
                    onSelect={() => {
                      const reason = window.prompt("Ban reason?");
                      if (!reason) return;
                      banMutation.mutate({
                        id: activeUserQuery.data!.id,
                        reason,
                      });
                      onAction();
                    }}
                    icon="⊘"
                    danger
                  >
                    Ban this user…
                  </CmdItem>
                ) : (
                  <CmdItem
                    value={`action-unban-${activeUserQuery.data.id}`}
                    onSelect={() => {
                      unbanMutation.mutate({ id: activeUserQuery.data!.id });
                      onAction();
                    }}
                    icon="↺"
                  >
                    Unban this user
                  </CmdItem>
                )}
                {[7, 14, 30].map((d) => (
                  <CmdItem
                    key={d}
                    value={`action-extend-${d}-${activeUserQuery.data.id}`}
                    onSelect={() => {
                      extendMutation.mutate({
                        id: activeUserQuery.data!.id,
                        days: d,
                      });
                      onAction();
                    }}
                    icon="⏱"
                  >
                    Extend trial +{d}d
                  </CmdItem>
                ))}
                {!activeUserQuery.data.deleted_at && (
                  <CmdItem
                    value={`action-delete-${activeUserQuery.data.id}`}
                    onSelect={() => {
                      const email = activeUserQuery.data!.email;
                      const confirm = window.prompt(
                        `Type the email to soft-delete:\n${email}`
                      );
                      if (confirm?.trim() !== email) return;
                      deleteMutation.mutate({ id: activeUserQuery.data!.id });
                      onAction();
                    }}
                    icon="✕"
                    danger
                  >
                    Delete this user…
                  </CmdItem>
                )}
              </Command.Group>
            )}

            {/* Search results */}
            {results.length > 0 && (
              <Command.Group heading="Users" className="palette-group">
                {results.map((u) => (
                  <CmdItem
                    key={u.id}
                    value={`user-${u.id}`}
                    onSelect={() => openUser(u.id)}
                    icon={
                      onlineSet.has(u.id) ? (
                        <StatusDot size={7} />
                      ) : (
                        "◔"
                      )
                    }
                    hint="↵ open · ⌘↵ full"
                    suffix={<TierBadge tier={u.subscription_tier} />}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                        e.preventDefault();
                        openUserFullDetail(u.id);
                      }
                    }}
                  >
                    {u.email}{" "}
                    <span className="text-xs text-zinc-500 font-mono">
                      @{u.handle}
                    </span>
                  </CmdItem>
                ))}
              </Command.Group>
            )}

            {/* Recent (when no search) */}
            {showingRecent && recent.length > 0 && (
              <Command.Group heading="Recent" className="palette-group">
                {recent.map((r) => (
                  <CmdItem
                    key={r.id}
                    value={`recent-${r.id}`}
                    onSelect={() => openUser(r.id)}
                    icon={
                      onlineSet.has(r.id) ? (
                        <StatusDot size={7} />
                      ) : (
                        "◷"
                      )
                    }
                  >
                    {r.email}
                  </CmdItem>
                ))}
              </Command.Group>
            )}

            {/* Navigation */}
            <Command.Group heading="Go to" className="palette-group">
              {navItems(meta).map(({ href, label, icon: Icon }) => (
                <CmdItem
                  key={href}
                  value={`nav-${href}`}
                  onSelect={() => {
                    router.push(href);
                    onAction();
                  }}
                  icon={<Icon className="size-4" aria-hidden />}
                >
                  {label}
                </CmdItem>
              ))}
            </Command.Group>

            {/* Global actions */}
            <Command.Group heading="Actions" className="palette-group">
              <CmdItem
                value="action-export-csv"
                onSelect={() => {
                  downloadUsersCsv();
                  onAction();
                }}
                icon="↓"
              >
                Export users CSV
              </CmdItem>
            </Command.Group>

            {!searchQuery.isFetching &&
              debounced.length > 0 &&
              results.length === 0 && (
                <Command.Empty className="px-4 py-6 text-center text-sm text-zinc-600">
                  No users match{" "}
                  <span className="text-zinc-300">{debounced}</span>
                </Command.Empty>
              )}
          </Command.List>

          <div className="border-t border-line px-4 py-2.5 flex items-center gap-4 text-xs text-zinc-600">
            <span className="flex items-center gap-1.5"><Kbd>↑↓</Kbd> move</span>
            <span className="flex items-center gap-1.5"><Kbd>↵</Kbd> open</span>
            <span className="flex items-center gap-1.5"><Kbd>⌘↵</Kbd> full detail</span>
            <span className="ml-auto flex items-center gap-1.5">
              <StatusDot size={5} />
              {onlineCount} online
            </span>
          </div>
        </div>

        {/* RIGHT: preview pane */}
        <PalettePreview value={activeValue} fallbackResults={results} />
      </Command>
    </div>
  );
}

function CmdItem({
  value,
  onSelect,
  icon,
  hint,
  suffix,
  danger,
  children,
  onKeyDown,
}: {
  value: string;
  onSelect: () => void;
  icon?: React.ReactNode;
  hint?: string;
  suffix?: React.ReactNode;
  danger?: boolean;
  children: React.ReactNode;
  onKeyDown?: React.KeyboardEventHandler<HTMLDivElement>;
}) {
  return (
    <Command.Item
      value={value}
      onSelect={onSelect}
      onKeyDown={onKeyDown}
      className={`flex items-center gap-3 px-3 py-2 text-sm cursor-pointer rounded-xl mx-2 my-0.5 border border-transparent ${
        danger ? "text-red-300" : "text-zinc-200"
      } data-[selected=true]:bg-cyan-500/10 data-[selected=true]:border-cyan-500/20`}
    >
      {icon && (
        <span
          className={`w-4 flex items-center justify-center text-xs ${danger ? "text-red-400" : "text-zinc-500"}`}
        >
          {icon}
        </span>
      )}
      <span className="flex-1 truncate">{children}</span>
      {suffix}
      {hint && (
        <Kbd>{hint}</Kbd>
      )}
    </Command.Item>
  );
}

function PalettePreview({
  value,
  fallbackResults,
}: {
  value: string;
  fallbackResults: UserListRow[];
}) {
  // Pull user id out of value: "user-<uuid>" | "recent-<uuid>" | "action-…-<uuid>"
  const m = value.match(/([0-9a-f-]{36})$/);
  const id = m?.[1] ?? null;

  // Try cache first via fallbackResults (avoids fetch).
  const cached = id ? fallbackResults.find((u) => u.id === id) : null;

  const detailQuery = useQuery({
    queryKey: ["user", id],
    queryFn: () => adminApi.users.get(id!),
    enabled: !!id,
    staleTime: 30_000,
  });

  if (!id) {
    return (
      <div className="hidden md:block p-5 text-xs text-zinc-500 leading-relaxed">
        <Eyebrow className="mb-3">tip</Eyebrow>
        <p>
          Start typing to search users by email. Pick a user from Recent, or
          jump to a page from Go to.
        </p>
        <p className="mt-3">
          When a user is open in the right pane, this palette also shows
          actions you can run on them.
        </p>
      </div>
    );
  }

  const d = detailQuery.data;
  const fallback = cached;

  return (
    <div className="hidden md:block p-5 text-xs space-y-4 overflow-y-auto">
      <div>
        <Eyebrow className="mb-2">user</Eyebrow>
        <div className="text-sm text-white truncate">
          {d?.email ?? fallback?.email ?? "…"}
        </div>
        <div className="font-mono text-[11px] text-zinc-600 truncate mt-1">
          {id}
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <TierBadge tier={d?.subscription_tier ?? fallback?.subscription_tier ?? "free"} />
        {(d?.is_banned ?? fallback?.is_banned) && (
          <Badge tone="red">banned</Badge>
        )}
        {(d?.deleted_at ?? fallback?.deleted_at) && (
          <Badge tone="red">deleted</Badge>
        )}
        {d?.is_admin && <StaffBadge />}
      </div>

      <FactLine label="Trial">{trialPreview(d?.trial_ends_at ?? fallback?.trial_ends_at ?? null, d?.trial_used ?? fallback?.trial_used ?? false)}</FactLine>
      <FactLine label="Signed up">
        {formatDate(d?.created_at ?? fallback?.created_at)}
      </FactLine>
      {fallback && (
        <>
          <FactLine label="Devices">{fallback.device_count}</FactLine>
          <FactLine label="Blob">{formatBytes(fallback.total_blob_bytes)}</FactLine>
        </>
      )}
      {(d?.admin_notes ?? "").length > 0 && (
        <div>
          <p className={`${CAPTION_CLASS} mb-1.5`}>Notes</p>
          <p className="text-xs text-zinc-400 whitespace-pre-wrap line-clamp-6">
            {d?.admin_notes}
          </p>
        </div>
      )}
    </div>
  );
}

function FactLine({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-2 text-xs">
      <span className="text-zinc-500 w-16 shrink-0">{label}</span>
      <span className="text-zinc-200 min-w-0 truncate">{children}</span>
    </div>
  );
}

function trialPreview(iso: string | null, used: boolean): string {
  const trial = trialStatus(iso);
  if (!trial) return used ? "none (used)" : "none";
  return trial.expired ? "expired" : `${trial.days}d left`;
}
