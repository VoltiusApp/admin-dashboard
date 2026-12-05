"use client";

import { useInfiniteQuery, keepPreviousData } from "@tanstack/react-query";
import { flexRender, tableFeatures, useTable, type ColumnDef } from "@tanstack/react-table";
import { useRouter, useSearchParams } from "next/navigation";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  adminApi,
  downloadUsersCsv,
  type UserListRow,
  type UsersResponse,
  type UsersQuery,
} from "@/app/lib/admin-client";
import { usePresence } from "@/app/lib/use-presence";
import { CopyButton } from "../../CopyButton";
import { UserPanel } from "./UserPanel";
import { BulkBar } from "./BulkBar";
import { StatusDot } from "./StatusDot";
import { Download, Pin, Search } from "lucide-react";
import { formatBytes, relAge, relDay, trialStatus } from "@/app/lib/format";
import {
  Badge,
  buttonClass,
  CHECKBOX_CLASS,
  cx,
  Eyebrow,
  INPUT_CLASS,
  StaffBadge,
  TierBadge,
} from "@/app/components/ui";

const NO_SELECTION: ReadonlySet<string> = new Set();

// No sorting, filtering or paging in the table itself: the server does those.
const features = tableFeatures({});

function usePinnedUsers() {
  const [pinned, setPinned] = useState<Set<string>>(() => {
    try {
      const stored = localStorage.getItem("admin_pinned_users");
      return new Set(stored ? JSON.parse(stored) : []);
    } catch {
      return new Set();
    }
  });

  function togglePin(id: string) {
    setPinned((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem("admin_pinned_users", JSON.stringify([...next]));
      } catch {}
      return next;
    });
  }

  return { pinned, togglePin };
}

export function UsersExplorer({
  initialData,
  initialParams,
}: {
  initialData: UsersResponse;
  initialParams: UsersQuery;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // URL-backed state.
  const selectedId = searchParams.get("u");
  const search = searchParams.get("search") ?? "";
  const tier = searchParams.get("tier") ?? "";
  const banned = searchParams.get("banned") ?? "";
  const deletedRaw = searchParams.get("deleted") ?? "";
  // Only last_seen_on is offered in the UI; anything else falls back to the
  // server default rather than sending a value the whitelist would reject.
  const sortRaw = searchParams.get("sort") === "last_seen_on" ? "last_seen_on" : "";
  const dirRaw = searchParams.get("dir");
  const dir = dirRaw === "asc" || dirRaw === "desc" ? dirRaw : "";

  // The typed search follows the URL when the URL changes from elsewhere (a link,
  // clearing a filter). Adjusted during render, not in an effect, and without a
  // remount, so focus and typing survive a submit.
  const [searchInput, setSearchInput] = useState(search);
  const [syncedSearch, setSyncedSearch] = useState(search);
  if (search !== syncedSearch) {
    setSyncedSearch(search);
    setSearchInput(search);
  }

  const filters: UsersQuery = useMemo(
    () => ({
      search: search || undefined,
      tier: tier || undefined,
      banned: banned ? banned === "true" : undefined,
      deleted:
        deletedRaw === "only" || deletedRaw === "any"
          ? (deletedRaw as "only" | "any")
          : undefined,
      sort: sortRaw ? "last_seen_on" : undefined,
      dir: dir || undefined,
    }),
    [search, tier, banned, deletedRaw, sortRaw, dir]
  );

  // A bulk run pauses the list's refetch, so its targets and counter hold still.
  const [bulkBusy, setBulkBusy] = useState(false);

  const usersQuery = useInfiniteQuery({
    queryKey: ["users", filters],
    queryFn: ({ pageParam }) =>
      adminApi.users.list({ ...filters, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((n, p) => n + p.users.length, 0);
      return loaded < lastPage.total ? allPages.length + 1 : undefined;
    },
    placeholderData: keepPreviousData,
    refetchInterval: bulkBusy ? false : 30_000,
    initialData: filtersEqual(filters, initialParams)
      ? { pages: [initialData], pageParams: [1] }
      : undefined,
  });

  // Infinite-scroll: fetch the next page when the sentinel scrolls into view.
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = usersQuery;
  useEffect(() => {
    const el = loadMoreRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { root: scrollRef.current, rootMargin: "300px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const { onlineSet, count: onlineCount } = usePresence();
  const { pinned, togglePin } = usePinnedUsers();

  // Selection for bulk actions. It belongs to one filter set (sorting keeps it):
  // changing the filters starts over, derived here instead of reset in an effect.
  const filtersKey = JSON.stringify([search, tier, banned, deletedRaw]);
  const [selection, setSelection] = useState<{ key: string; ids: ReadonlySet<string> }>({
    key: filtersKey,
    ids: NO_SELECTION,
  });
  const selected = selection.key === filtersKey ? selection.ids : NO_SELECTION;
  const setSelected = (ids: ReadonlySet<string>) => setSelection({ key: filtersKey, ids });
  const toggleSelected = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  function updateParams(patch: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    router.replace(`/admin/users?${next.toString()}`, { scroll: false });
  }

  function selectUser(id: string | null) {
    updateParams({ u: id });
  }

  // none -> asc -> desc -> none. Ascending first: the reason to sort by Seen is
  // to surface the stalest accounts, and those are the oldest dates.
  function cycleSeenSort() {
    if (!sortRaw) updateParams({ sort: "last_seen_on", dir: "asc" });
    else if (dir === "asc") updateParams({ sort: "last_seen_on", dir: "desc" });
    else updateParams({ sort: null, dir: null });
  }

  const rows = useMemo(
    () => usersQuery.data?.pages.flatMap((p) => p.users) ?? [],
    [usersQuery.data]
  );
  const total = usersQuery.data?.pages[0]?.total ?? 0;

  const sortedRows = useMemo(() => {
    const p = rows.filter((r) => pinned.has(r.id));
    const rest = rows.filter((r) => !pinned.has(r.id));
    return [...p, ...rest];
  }, [rows, pinned]);

  const pinnedCount = sortedRows.filter((r) => pinned.has(r.id)).length;
  // Only users still in the loaded list: a refetch can drop someone who stays ticked.
  const selectedRows = useMemo(() => sortedRows.filter((r) => selected.has(r.id)), [sortedRows, selected]);

  const columns: ColumnDef<typeof features, UserListRow>[] = useMemo(
    () => [
      {
        id: "select",
        header: () => {
          const count = sortedRows.filter((r) => selected.has(r.id)).length;
          const all = count > 0 && count === sortedRows.length;
          return (
            <input
              type="checkbox"
              aria-label={all ? "Deselect all loaded users" : "Select all loaded users"}
              checked={all}
              // Some but not all loaded rows, e.g. after the next page came in.
              ref={(el) => {
                if (el) el.indeterminate = count > 0 && !all;
              }}
              disabled={bulkBusy}
              onChange={() => setSelected(count > 0 ? NO_SELECTION : new Set(sortedRows.map((r) => r.id)))}
              className={CHECKBOX_CLASS}
            />
          );
        },
        cell: (c) => (
          <input
            type="checkbox"
            aria-label={`Select ${c.row.original.email}`}
            checked={selected.has(c.row.original.id)}
            disabled={bulkBusy}
            onClick={(e) => e.stopPropagation()}
            onChange={() => toggleSelected(c.row.original.id)}
            className={CHECKBOX_CLASS}
          />
        ),
      },
      {
        id: "pin",
        header: "",
        cell: (c) => {
          const isPinned = pinned.has(c.row.original.id);
          return (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                togglePin(c.row.original.id);
              }}
              title={isPinned ? "Unpin" : "Pin to top"}
              className={`transition-opacity ${isPinned ? "text-cyan-400" : "text-zinc-600 hover:text-zinc-300 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"}`}
              aria-label={isPinned ? "Unpin" : "Pin to top"}
            >
              <Pin className={`size-3.5 ${isPinned ? "fill-current" : ""}`} aria-hidden />
            </button>
          );
        },
      },
      {
        id: "online",
        header: "",
        cell: (c) => {
          const online = onlineSet.has(c.row.original.id);
          return (
            <div className="flex items-center justify-center w-3">
              {online ? (
                <StatusDot
                  
                  size={7}
                  title="Online, active sync connection"
                />
              ) : null}
            </div>
          );
        },
      },
      {
        accessorKey: "email",
        header: "Email",
        cell: (c) => {
          const u = c.row.original;
          return (
            <div className="min-w-0 max-w-[220px]">
              <div className="flex items-center gap-2 min-w-0">
                <span className="truncate text-white">{u.email}</span>
                {u.is_admin && <StaffBadge />}
              </div>
              <div className="flex items-center gap-1 min-w-0 text-xs text-zinc-500">
                <span className="truncate font-mono">@{u.handle}</span>
                <CopyButton value={u.handle} label="handle" />
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "subscription_tier",
        header: "Tier",
        cell: (c) => (
          <TierBadge tier={c.row.original.subscription_tier} />
        ),
      },
      {
        id: "trial",
        header: "Trial",
        cell: (c) => {
          const t = trialStatus(c.row.original.trial_ends_at);
          if (!t) return <span className="text-zinc-700">—</span>;
          return (
            <span className={t.urgent ? "text-red-300" : "text-zinc-400"}>
              {t.expired ? "exp" : `${t.days}d`}
            </span>
          );
        },
      },
      {
        accessorKey: "total_blob_bytes",
        header: "Blob",
        cell: (c) => (
          <span className="text-zinc-500 tabular-nums">
            {formatBytes(c.row.original.total_blob_bytes)}
          </span>
        ),
      },
      {
        accessorKey: "device_count",
        header: "Dev",
        cell: (c) => (
          <span className="text-zinc-500 tabular-nums">
            {c.row.original.device_count ?? 0}
          </span>
        ),
      },
      {
        accessorKey: "last_seen_on",
        header: () => (
          <button
            type="button"
            onClick={cycleSeenSort}
            className="uppercase tracking-widest hover:text-zinc-300 flex items-center gap-1"
            title={
              !sortRaw
                ? "Sort by last seen (oldest first)"
                : dir === "asc"
                  ? "Sort by last seen (most recent first)"
                  : "Clear sort"
            }
          >
            Seen
            <span className="text-cyan-400">
              {sortRaw ? (dir === "asc" ? "\u2191" : "\u2193") : ""}
            </span>
          </button>
        ),
        cell: (c) => {
          const seen = relDay(c.row.original.last_seen_on);
          if (!seen) {
            return (
              <span
                className="text-zinc-700"
                title="Not seen since activity tracking shipped: unknown, not inactive"
              >
                —
              </span>
            );
          }
          // Dim past 90 days, flag past a year: a candidate stale account.
          const tone =
            seen.days >= 365
              ? "text-red-300"
              : seen.days >= 90
                ? "text-amber-300/80"
                : "text-zinc-500";
          return (
            <span className={tone} title={c.row.original.last_seen_on ?? undefined}>
              {seen.text}
            </span>
          );
        },
      },
      {
        accessorKey: "created_at",
        header: "Age",
        cell: (c) => (
          <span className="text-zinc-600">
            {relAge(c.row.original.created_at)}
          </span>
        ),
      },
      {
        id: "status",
        header: "",
        cell: (c) => {
          const u = c.row.original;
          return (
            <div className="flex gap-1">
              {u.deleted_at && <Badge tone="red">del</Badge>}
              {u.is_banned && <Badge tone="red">ban</Badge>}
            </div>
          );
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onlineSet, pinned, togglePin, sortRaw, dir, selected, sortedRows, bulkBusy]
  );

  const table = useTable({ features, columns, data: sortedRows });

  return (
    <div className="h-full grid grid-cols-1 xl:grid-cols-[minmax(0,660px)_1fr]">
      {/* LEFT: list */}
      <div className="flex flex-col border-r border-line min-h-0 bg-canvas/40">
        {/* Header */}
        <div className="px-5 pt-6 pb-4 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <Eyebrow className="mb-2">users</Eyebrow>
            <div className="flex items-baseline gap-2">
              <h1 className="text-2xl font-semibold text-white tracking-tight">Users</h1>
              <span className="text-sm text-zinc-500 tabular-nums">{total.toLocaleString()}</span>
            </div>
            <div className="flex items-center gap-3 mt-1.5 text-xs text-zinc-500">
              <span className="flex items-center gap-1.5" title="Live sync subscribers">
                <StatusDot size={6} />
                {onlineCount} online
              </span>
              {usersQuery.isFetching && <span className="text-zinc-600">syncing…</span>}
            </div>
          </div>
          <button type="button" onClick={downloadUsersCsv} className={buttonClass("secondary", "sm")}>
            <Download className="size-3.5" aria-hidden />
            CSV
          </button>
        </div>

        {/* Search */}
        <form
          className="px-5 pb-3"
          onSubmit={(e) => {
            e.preventDefault();
            updateParams({ search: searchInput.trim() || null, page: null });
          }}
        >
          <div className="relative">
            <Search className="size-4 text-zinc-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search email or @handle, then Enter"
              disabled={bulkBusy}
              className={cx(INPUT_CLASS, "pl-9")}
            />
          </div>
        </form>

        {/* Filter chips */}
        <div className="px-5 pb-4 border-b border-line flex gap-1.5 flex-wrap">
          <Chip disabled={bulkBusy} active={!deletedRaw} onClick={() => updateParams({ deleted: null, page: null })}>
            Active
          </Chip>
          <Chip
            disabled={bulkBusy}
            active={deletedRaw === "only"}
            onClick={() => updateParams({ deleted: "only", page: null })}
          >
            Pending deletion
          </Chip>
          <Chip
            disabled={bulkBusy}
            active={banned === "true"}
            onClick={() => updateParams({ banned: banned === "true" ? null : "true", page: null })}
          >
            Banned
          </Chip>
          <span aria-hidden className="w-px bg-line mx-1" />
          {(["pro", "teams", "business"] as const).map((t) => (
            <Chip
              key={t}
              disabled={bulkBusy}
              active={tier === t}
              onClick={() => updateParams({ tier: tier === t ? null : t, page: null })}
            >
              {t[0].toUpperCase() + t.slice(1)}
            </Chip>
          ))}
        </div>

        {(selectedRows.length > 0 || bulkBusy) && (
          <BulkBar
            rows={selectedRows}
            busy={bulkBusy}
            onBusyChange={setBulkBusy}
            onClear={() => setSelected(NO_SELECTION)}
            onFailed={(ids) => setSelected(new Set(ids))}
          />
        )}

        {/* Table */}
        <div ref={scrollRef} className="flex-1 overflow-auto">
          <table className="w-full text-[13px]">
            <thead className="sticky top-0 bg-canvas/95 backdrop-blur z-10">
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id} className="border-b border-line">
                  {hg.headers.map((h) => (
                    <th
                      key={h.id}
                      className="text-left text-[11px] text-zinc-500 font-medium px-3 py-2.5 uppercase tracking-widest whitespace-nowrap"
                    >
                      {flexRender(h.column.columnDef.header, h.getContext())}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {rows.length === 0 && !usersQuery.isLoading && (
                <tr>
                  <td
                    colSpan={columns.length}
                    className="text-center text-sm text-zinc-600 py-10"
                  >
                    No users match these filters.
                  </td>
                </tr>
              )}
              {table.getRowModel().rows.map((row, idx) => {
                const u = row.original;
                const isSelected = u.id === selectedId;
                const isPinned = pinned.has(u.id);
                const showSeparator = idx === pinnedCount && pinnedCount > 0;
                return (
                  <Fragment key={u.id}>
                    {showSeparator && (
                      <tr key="separator">
                        <td colSpan={columns.length} className="px-3 py-1">
                          <div className="border-t border-line-strong" />
                        </td>
                      </tr>
                    )}
                    <tr
                      key={u.id}
                      onClick={() => selectUser(u.id)}
                      className={`group cursor-pointer border-b border-line transition-colors ${
                        isSelected ? "bg-cyan-500/[0.07]" : "hover:bg-raised/70"
                      } ${u.deleted_at ? "opacity-60" : ""}`}
                    >
                      {row.getAllCells().map((cell, ci) => (
                        <td
                          key={cell.id}
                          className={`px-3 py-2 ${cell.column.id === "email" ? "" : "whitespace-nowrap"} ${ci === 0 ? (isSelected ? "border-l-2 border-cyan-400" : isPinned ? "border-l-2 border-cyan-500/30" : "border-l-2 border-transparent") : ""}`}
                        >
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext()
                          )}
                        </td>
                      ))}
                    </tr>
                  </Fragment>
                );
              })}
            </tbody>
          </table>
          {/* Infinite-scroll sentinel */}
          <div ref={loadMoreRef} aria-hidden className="h-1" />
        </div>

        {/* Status */}
        <div className="px-5 py-2.5 border-t border-line flex items-center justify-between text-xs text-zinc-500 tabular-nums">
          <div>
            {rows.length} of {total} loaded
          </div>
          {usersQuery.isFetchingNextPage && <div>Loading more…</div>}
        </div>
      </div>

      {/* RIGHT: detail */}
      <div className="min-h-0 overflow-hidden bg-surface/40">
        {selectedId ? (
          <UserPanel key={selectedId} id={selectedId} />
        ) : (
          <EmptyDetail count={rows.length} />
        )}
      </div>
    </div>
  );
}

function Chip({
  active,
  onClick,
  disabled,
  children,
}: {
  active: boolean;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={`px-3 py-1 rounded-full border text-xs transition-colors ${
        active
          ? "border-cyan-500/30 bg-cyan-500/10 text-cyan-300"
          : "border-line text-zinc-500 hover:text-white hover:border-zinc-600"
      } disabled:opacity-50 disabled:pointer-events-none`}
    >
      {children}
    </button>
  );
}

function EmptyDetail({ count }: { count: number }) {
  return (
    <div className="h-full flex items-center justify-center p-6">
      <div className="text-center max-w-xs">
        <Eyebrow className="mb-2">details</Eyebrow>
        <p className="text-sm text-zinc-500">
          {count === 0
            ? "No users to select."
            : "Pick an account from the list to see its details and act on it."}
        </p>
      </div>
    </div>
  );
}

function filtersEqual(a: UsersQuery, b: UsersQuery): boolean {
  return (
    (a.search ?? "") === (b.search ?? "") &&
    (a.tier ?? "") === (b.tier ?? "") &&
    (a.banned ?? undefined) === (b.banned ?? undefined) &&
    (a.deleted ?? "") === (b.deleted ?? "") &&
    (a.sort ?? "") === (b.sort ?? "") &&
    (a.dir ?? "") === (b.dir ?? "")
  );
}
