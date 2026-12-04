"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import Link from "next/link";
import { toast } from "sonner";
import { useState } from "react";
import {
  adminApi,
  type UserDetail,
  type UsersResponse,
} from "@/app/lib/admin-client";
import { usePresence } from "@/app/lib/use-presence";
import { CopyButton } from "../../CopyButton";
import { StatusDot } from "./StatusDot";
import { ArrowUpRight } from "lucide-react";
import {
  formatDateTime,
  graceRemaining,
  GRACE_DAYS,
  relTime,
  trialStatus,
} from "@/app/lib/format";
import {
  Badge,
  buttonClass,
  CAPTION_CLASS,
  Card,
  Eyebrow,
  INPUT_CLASS,
  INPUT_DANGER_CLASS,
  LINK_CLASS,
  MUTED_LINK_CLASS,
  Notice,
  Section,
  TIER_TONE,
  type Tone,
} from "@/app/components/ui";

export function UserPanel({ id }: { id: string }) {
  const qc = useQueryClient();
  const { onlineSet } = usePresence();
  const isOnline = onlineSet.has(id);
  const userQuery = useQuery({
    queryKey: ["user", id],
    queryFn: () => adminApi.users.get(id),
  });
  const auditQuery = useQuery({
    queryKey: ["user", id, "audit"],
    queryFn: () => adminApi.users.audit(id, 10),
  });

  const invalidateUser = () => {
    qc.invalidateQueries({ queryKey: ["user", id] });
    qc.invalidateQueries({ queryKey: ["users"] });
  };

  const banMutation = useMutation({
    mutationFn: ({ reason }: { reason: string }) =>
      adminApi.users.ban(id, reason),
    onMutate: async () => {
      await qc.cancelQueries({ queryKey: ["user", id] });
      const prev = qc.getQueryData<UserDetail>(["user", id]);
      if (prev) {
        qc.setQueryData<UserDetail>(["user", id], {
          ...prev,
          is_banned: true,
        });
      }
      patchUsersListCache(qc, id, (r) => ({ ...r, is_banned: true }));
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(["user", id], ctx.prev);
      invalidateUser();
      toast.error("Failed to ban user");
    },
    onSuccess: (_d, vars) => {
      toast.success(`Banned ${userQuery.data?.email ?? "user"}`, {
        action: {
          label: "Undo",
          onClick: () => unbanMutation.mutate(),
        },
        description: vars.reason,
      });
    },
    onSettled: invalidateUser,
  });

  const unbanMutation = useMutation({
    mutationFn: () => adminApi.users.unban(id),
    onMutate: async () => {
      await qc.cancelQueries({ queryKey: ["user", id] });
      const prev = qc.getQueryData<UserDetail>(["user", id]);
      if (prev) {
        qc.setQueryData<UserDetail>(["user", id], {
          ...prev,
          is_banned: false,
        });
      }
      patchUsersListCache(qc, id, (r) => ({ ...r, is_banned: false }));
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(["user", id], ctx.prev);
      invalidateUser();
      toast.error("Failed to unban user");
    },
    onSuccess: () => {
      toast.success(`Unbanned ${userQuery.data?.email ?? "user"}`);
    },
    onSettled: invalidateUser,
  });

  const clearTwoFactorMutation = useMutation({
    mutationFn: () => adminApi.users.clearTwoFactor(id),
    onError: () => {
      toast.error("Failed to clear two-factor authentication");
    },
    onSuccess: () => {
      toast.success(`Cleared two-factor for ${userQuery.data?.email ?? "user"}`, {
        description: "Their sessions were ended. The master password alone signs in now.",
      });
    },
    onSettled: invalidateUser,
  });

  const tierMutation = useMutation({
    mutationFn: ({ tier }: { tier: string }) =>
      adminApi.users.patch(id, { tier }),
    onMutate: async ({ tier }) => {
      await qc.cancelQueries({ queryKey: ["user", id] });
      const prev = qc.getQueryData<UserDetail>(["user", id]);
      if (prev) {
        qc.setQueryData<UserDetail>(["user", id], {
          ...prev,
          subscription_tier: tier,
        });
      }
      patchUsersListCache(qc, id, (r) => ({ ...r, subscription_tier: tier }));
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(["user", id], ctx.prev);
      invalidateUser();
      toast.error("Failed to change tier");
    },
    onSuccess: (_d, vars) => {
      const oldTier = userQuery.data?.subscription_tier;
      toast.success(`Set tier ${vars.tier}`, {
        action: oldTier
          ? {
              label: "Undo",
              onClick: () => tierMutation.mutate({ tier: oldTier }),
            }
          : undefined,
      });
    },
    onSettled: invalidateUser,
  });

  const deleteMutation = useMutation({
    mutationFn: ({ reason }: { reason: string | null }) =>
      adminApi.users.delete(id, { reason }),
    onSuccess: (result) => {
      if (!result.ok) {
        toast.error(result.message ?? `Delete failed (${result.status})`);
        return;
      }
      toast.success(`Deleted ${userQuery.data?.email ?? "user"}`, {
        description: "Purges in 7 days. Restore from the panel.",
        action: {
          label: "Undo",
          onClick: () => restoreMutation.mutate(),
        },
      });
      invalidateUser();
    },
    onError: () => toast.error("Failed to delete user"),
  });

  const restoreMutation = useMutation({
    mutationFn: () => adminApi.users.restore(id),
    onSuccess: () => {
      toast.success(`Restored ${userQuery.data?.email ?? "user"}`);
      invalidateUser();
    },
    onError: () => toast.error("Failed to restore user"),
  });

  const extendTrialMutation = useMutation({
    mutationFn: ({ days }: { days: number }) =>
      adminApi.users.extendTrial(id, days),
    onSuccess: (_d, vars) => {
      if (vars.days > 0) {
        toast.success(`Extended trial by ${vars.days}d`);
      } else {
        toast.success(`Reduced trial by ${Math.abs(vars.days)}d`);
      }
      invalidateUser();
    },
    onError: () => toast.error("Failed to update trial"),
  });

  const clearTrialMutation = useMutation({
    mutationFn: () => adminApi.users.clearTrial(id),
    onSuccess: () => {
      toast.success("Trial removed");
      invalidateUser();
    },
    onError: () => toast.error("Failed to remove trial"),
  });

  if (userQuery.isLoading) {
    return (
      <div className="p-6 text-sm text-zinc-500">Loading user…</div>
    );
  }
  if (userQuery.isError || !userQuery.data) {
    return (
      <div className="p-6">
        <Notice tone="error">Failed to load user.</Notice>
      </div>
    );
  }

  const user = userQuery.data;

  return (
    <div className="flex flex-col h-full">
      {/* Sticky header */}
      <div className="border-b border-line bg-canvas/60 backdrop-blur px-6 pt-6 pb-5 flex items-start gap-3 flex-wrap">
        <div className="flex-1 min-w-0">
          <Eyebrow className="mb-2">account</Eyebrow>
          <div className="flex items-center gap-2">
            {isOnline && (
              <StatusDot size={8} title="Online, active sync connection" />
            )}
            <h2 className="text-lg font-semibold text-white truncate">{user.email}</h2>
          </div>
          <div className="flex items-center gap-1.5 mt-1 min-w-0 text-sm text-zinc-400">
            <span className="font-mono truncate">@{user.handle}</span>
            <CopyButton value={user.handle} label="handle" />
          </div>
          <div className="flex items-center gap-1.5 mt-0.5 min-w-0 text-xs text-zinc-600 font-mono">
            <span className="truncate">{user.id}</span>
            <CopyButton value={user.id} label="user id" />
          </div>
          {(user.deleted_at || user.is_banned || user.is_admin) && (
            <div className="flex gap-1.5 mt-3">
              {user.deleted_at && <Badge tone="red">deleted</Badge>}
              {user.is_banned && <Badge tone="red">banned</Badge>}
              {user.is_admin && <Badge tone="amber">admin</Badge>}
            </div>
          )}
        </div>
        <Link href={`/admin/users/${user.id}`} className={buttonClass("secondary", "sm")}>
          Full detail
          <ArrowUpRight className="size-3.5" aria-hidden />
        </Link>
      </div>

      <div className="flex-1 overflow-auto p-6 space-y-8">
        {user.deleted_at && (
          <DeletionBanner
            deletedAt={user.deleted_at}
            reason={user.deletion_reason}
            by={user.deleted_by}
            restoring={restoreMutation.isPending}
            onRestore={() => restoreMutation.mutate()}
          />
        )}

        {/* Quick facts grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Fact label="Tier">
            <TierMenu
              current={user.subscription_tier}
              disabled={tierMutation.isPending}
              onChange={(tier) => tierMutation.mutate({ tier })}
            />
          </Fact>
          <Fact label="Trial">
            <TrialControl
              endsAt={user.trial_ends_at}
              used={user.trial_used}
              pending={extendTrialMutation.isPending || clearTrialMutation.isPending}
              onExtend={(days) => extendTrialMutation.mutate({ days })}
              onClear={() => clearTrialMutation.mutate()}
            />
          </Fact>
          <Fact label="Signed up">{formatDateTime(user.created_at)}</Fact>
          <Fact label="LS customer">
            {user.ls_customer_id ? (
              <a
                href={`https://app.lemonsqueezy.com/customers/${user.ls_customer_id}`}
                target="_blank"
                rel="noreferrer"
                className={`${LINK_CLASS} font-mono`}
              >
                {user.ls_customer_id.slice(0, 12)}…
              </a>
            ) : (
              <span className="text-zinc-600">—</span>
            )}
          </Fact>
        </div>

        {/* Ban / unban */}
        <Section title="moderation">
          {user.is_banned ? (
            <BanRow
              reason={user.ban_reason}
              bannedAt={user.banned_at}
              pending={unbanMutation.isPending}
              onUnban={() => unbanMutation.mutate()}
            />
          ) : (
            <BanForm
              pending={banMutation.isPending}
              onBan={(reason) => banMutation.mutate({ reason })}
            />
          )}
        </Section>

        {user.two_factor_enabled && (
          <Section title="two-factor authentication">
            <TwoFactorRow
              pending={clearTwoFactorMutation.isPending}
              onClear={() => clearTwoFactorMutation.mutate()}
            />
          </Section>
        )}

        {/* Notes */}
        {user.admin_notes && (
          <Section title="admin notes">
            <p className="text-sm text-zinc-300 whitespace-pre-wrap">
              {user.admin_notes}
            </p>
          </Section>
        )}

        {/* Recent activity */}
        <Section title="recent activity" right={<Link href={`/admin/audit?target_id=${user.id}`} className={MUTED_LINK_CLASS}>Audit log →</Link>}>
          {auditQuery.isLoading ? (
            <p className="text-sm text-zinc-600">Loading…</p>
          ) : !auditQuery.data || auditQuery.data.length === 0 ? (
            <p className="text-sm text-zinc-600">No audit entries.</p>
          ) : (
            <ul className="divide-y divide-line -my-2">
              {auditQuery.data.slice(0, 8).map((a) => (
                <li
                  key={a.id}
                  className="text-sm flex items-baseline gap-2 py-2"
                >
                  <span className={`font-mono text-xs ${actionColor(a.action)}`}>
                    {a.action}
                  </span>
                  <span className="text-zinc-600 text-xs ml-auto whitespace-nowrap">
                    {relTime(a.created_at, { ago: true })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        {/* Danger zone */}
        {!user.deleted_at && (
          <Section title="danger zone" tone="danger">
            <DeleteButton
              email={user.email}
              pending={deleteMutation.isPending}
              onDelete={(reason) => deleteMutation.mutate({ reason })}
            />
          </Section>
        )}
      </div>
    </div>
  );
}

function patchUsersListCache(
  qc: ReturnType<typeof useQueryClient>,
  userId: string,
  patch: (row: UserListRow) => UserListRow
) {
  // The list is an infinite query, so the cache holds { pages, pageParams } —
  // patch every page. Never throw: this runs inside onMutate, and a throw there
  // aborts the mutation before mutationFn ever fires.
  const queries = qc.getQueriesData<UsersInfiniteData>({ queryKey: ["users"] });
  for (const [key, data] of queries) {
    if (!data?.pages) continue;
    qc.setQueryData<UsersInfiniteData>(key, {
      ...data,
      pages: data.pages.map((page) => ({
        ...page,
        users: page.users.map((u) => (u.id === userId ? patch(u) : u)),
      })),
    });
  }
}

type UsersInfiniteData = InfiniteData<UsersResponse, number>;

type UserListRow = UsersResponse["users"][number];

// ─── Subcomponents ────────────────────────────────────────────────────────────

function Fact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="p-4">
      <p className={`${CAPTION_CLASS} mb-2`}>{label}</p>
      <div className="text-sm text-zinc-200">{children}</div>
    </Card>
  );
}

// The current tier button is disabled but must not look dimmed, so disabled styling sits on the other pills only.
const PILL_CLASS = "font-mono text-[11px] px-2 py-0.5 rounded-full border transition-colors";
const TRIAL_STEP_CLASS = `${PILL_CLASS} text-zinc-500 hover:text-white border-line hover:border-zinc-600 disabled:opacity-50`;

const TIER_ACTIVE: Partial<Record<Tone, string>> = {
  neutral: "border-zinc-600 bg-zinc-700/30 text-zinc-200",
  cyan: "border-cyan-500/40 bg-cyan-500/15 text-cyan-200",
  violet: "border-violet-400/40 bg-violet-400/15 text-violet-100",
  emerald: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
};

function TierMenu({
  current,
  disabled,
  onChange,
}: {
  current: string;
  disabled: boolean;
  onChange: (tier: string) => void;
}) {
  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {(["free", "pro", "teams", "business"] as const).map((tier) => (
        <button
          key={tier}
          type="button"
          disabled={disabled || tier === current}
          onClick={() => onChange(tier)}
          aria-pressed={tier === current}
          className={`${PILL_CLASS} ${
            tier === current
              ? TIER_ACTIVE[TIER_TONE[tier]]
              : "border-line text-zinc-500 hover:text-white hover:border-zinc-600"
          } ${disabled && tier !== current ? "opacity-50" : ""}`}
        >
          {tier}
        </button>
      ))}
    </div>
  );
}

function TrialControl({
  endsAt,
  used,
  pending,
  onExtend,
  onClear,
}: {
  endsAt: string | null;
  used: boolean;
  pending: boolean;
  onExtend: (days: number) => void;
  onClear: () => void;
}) {
  const trial = trialStatus(endsAt);
  const hasActiveTrial = trial !== null;
  const label = !trial ? (
    <span className="text-zinc-600">no trial</span>
  ) : (
    <span className={trial.urgent ? "text-red-300" : "text-zinc-200"}>
      {trial.expired ? "expired" : `${trial.days}d left`}
    </span>
  );
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2 flex-wrap">
        {label}
        {used && <span className="text-xs text-zinc-600">(used)</span>}
      </div>
      <div className="flex gap-1 flex-wrap mt-1">
        {hasActiveTrial && [7, 14].map((d) => (
          <button
            key={`-${d}`}
            type="button"
            disabled={pending}
            onClick={() => onExtend(-d)}
            className={TRIAL_STEP_CLASS}
          >
            -{d}d
          </button>
        ))}
        {[7, 14, 30].map((d) => (
          <button
            key={`+${d}`}
            type="button"
            disabled={pending}
            onClick={() => onExtend(d)}
            className={TRIAL_STEP_CLASS}
          >
            +{d}d
          </button>
        ))}
        {hasActiveTrial && (
          <button
            type="button"
            disabled={pending}
            onClick={onClear}
            className={`${PILL_CLASS} text-red-400/80 hover:text-red-300 border-line hover:border-red-500/40 disabled:opacity-50 ml-1`}
          >
            Remove
          </button>
        )}
      </div>
    </div>
  );
}

function TwoFactorRow({
  pending,
  onClear,
}: {
  pending: boolean;
  onClear: () => void;
}) {
  // Two clicks: this hands the account back to whoever knows the master password.
  const [armed, setArmed] = useState(false);
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="text-sm text-zinc-200 min-w-0">
        <div className="flex items-center gap-2"><Badge tone="emerald">on</Badge></div>
        <div className="text-zinc-500 text-xs mt-2">
          Clear only for someone who lost both the authenticator and the
          recovery codes, after checking who is asking.
        </div>
      </div>
      <button
        type="button"
        disabled={pending}
        onClick={() => (armed ? onClear() : setArmed(true))}
        onBlur={() => setArmed(false)}
        className={buttonClass("danger", "sm", "shrink-0")}
      >
        {pending ? "…" : armed ? "Confirm clear" : "Clear"}
      </button>
    </div>
  );
}

function BanRow({
  reason,
  bannedAt,
  pending,
  onUnban,
}: {
  reason: string | null;
  bannedAt: string | null;
  pending: boolean;
  onUnban: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="text-sm text-red-200 min-w-0">
        <div>{reason ?? "no reason given"}</div>
        {bannedAt && (
          <div className="text-zinc-500 text-xs mt-1">{formatDateTime(bannedAt)}</div>
        )}
      </div>
      <button
        type="button"
        disabled={pending}
        onClick={onUnban}
        className={buttonClass("success", "sm", "shrink-0")}
      >
        {pending ? "…" : "Unban"}
      </button>
    </div>
  );
}

function BanForm({
  pending,
  onBan,
}: {
  pending: boolean;
  onBan: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!reason.trim()) return;
        onBan(reason.trim());
        setReason("");
      }}
      className="flex gap-2"
    >
      <input
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Ban reason"
        className={INPUT_CLASS}
      />
      <button
        type="submit"
        disabled={pending || !reason.trim()}
        className={buttonClass("danger", "md", "shrink-0")}
      >
        {pending ? "…" : "Ban"}
      </button>
    </form>
  );
}

function DeleteButton({
  email,
  pending,
  onDelete,
}: {
  email: string;
  pending: boolean;
  onDelete: (reason: string | null) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [reason, setReason] = useState("");

  if (!confirming) {
    return (
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-zinc-500">
          Soft delete with a {GRACE_DAYS}-day grace period. Purging for good lives on the full
          detail page.
        </p>
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className={buttonClass("danger", "sm", "shrink-0")}
        >
          Delete…
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (confirm.trim() !== email) return;
        onDelete(reason.trim() || null);
        setConfirming(false);
        setConfirm("");
        setReason("");
      }}
      className="space-y-3"
    >
      <p className="text-sm text-red-300">
        Type <span className="font-mono text-white">{email}</span> to confirm:
      </p>
      <input
        autoFocus
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        className={INPUT_DANGER_CLASS}
      />
      <input
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Reason (optional)"
        className={INPUT_CLASS}
      />
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            setConfirming(false);
            setConfirm("");
            setReason("");
          }}
          className={buttonClass("ghost", "sm")}
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={pending || confirm.trim() !== email}
          className={buttonClass("danger", "sm")}
        >
          {pending ? "…" : "Soft delete"}
        </button>
      </div>
    </form>
  );
}

function DeletionBanner({
  deletedAt,
  reason,
  by,
  restoring,
  onRestore,
}: {
  deletedAt: string;
  reason: string | null;
  by: string | null;
  restoring: boolean;
  onRestore: () => void;
}) {
  const grace = graceRemaining(deletedAt);
  return (
    <Notice
      tone="error"
      title="Pending deletion"
      actions={
        <button
          type="button"
          onClick={onRestore}
          disabled={restoring}
          className={buttonClass("success", "sm")}
        >
          {restoring ? "…" : "Restore"}
        </button>
      }
    >
      <p>
        Deleted {formatDateTime(deletedAt)}
        {by && <> by {by}</>}
        {reason && <>: {reason}</>}
      </p>
      <p className={grace.expired ? "font-semibold" : "opacity-80"}>{grace.text}</p>
    </Notice>
  );
}

function actionColor(action: string): string {
  if (action.startsWith("delete") || action.startsWith("ban"))
    return "text-red-300";
  if (action.startsWith("restore") || action.startsWith("unban"))
    return "text-emerald-300";
  if (action.startsWith("patch") || action.startsWith("set_flag"))
    return "text-amber-200";
  return "text-zinc-300";
}
