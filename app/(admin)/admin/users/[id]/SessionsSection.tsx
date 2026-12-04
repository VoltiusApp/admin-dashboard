"use client";

import { useState, useTransition } from "react";
import { ConfirmButton } from "@/app/components/ConfirmButton";
import { DATE_TD_CLASS, EmptyState, TABLE_CLASS, TD_CLASS, TH_CLASS, TR_CLASS } from "@/app/components/ui";
import { formatDateTime, relTime } from "@/app/lib/format";
import { endAllSessionsAction, endSessionAction } from "./actions";

export interface LoginSession {
  id: string;
  device_name: string | null;
  platform: string | null;
  client: string | null;
  created_at: string;
  last_seen_at: string;
}

/** The user's signed-in devices, each with a two-click sign-out, and a sign-out for all of them. */
export function SessionsSection({ userId, sessions }: { userId: string; sessions: LoginSession[] }) {
  const [pending, startTransition] = useTransition();
  // Which button started the running action: only that one shows "…", the rest are just blocked.
  const [running, setRunning] = useState<string | null>(null);
  const run = (key: string, action: () => Promise<void>) => {
    setRunning(key);
    startTransition(action);
  };
  const busy = (key: string) => pending && running === key;
  return (
    <div>
      <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line">
        <p className="text-sm text-zinc-500">
          Signing out everywhere also ends sign-ins from before sessions were tracked, which this
          list can&apos;t show.
        </p>
        <ConfirmButton
          pending={busy("all")}
          disabled={pending}
          onConfirm={() => run("all", () => endAllSessionsAction(userId))}
          confirmLabel="Confirm sign out everywhere"
          pendingLabel="Signing out…"
        >
          Sign out everywhere
        </ConfirmButton>
      </div>
      {sessions.length === 0 ? (
        <EmptyState>No signed-in devices.</EmptyState>
      ) : (
        <table className={TABLE_CLASS}>
          <thead>
            <tr>
              <th className={TH_CLASS}>Device</th>
              <th className={TH_CLASS}>Signed in</th>
              <th className={TH_CLASS}>Last seen</th>
              <th className={TH_CLASS}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {sessions.map((s) => (
              <tr key={s.id} className={TR_CLASS}>
                <td className={TD_CLASS}>
                  <span className="text-zinc-200">{s.device_name ?? "Unnamed device"}</span>
                  <span className="block text-xs text-zinc-500">
                    {[s.platform, s.client].filter(Boolean).join(" · ") || "no details sent"}
                  </span>
                </td>
                <td className={DATE_TD_CLASS}>{formatDateTime(s.created_at)}</td>
                <td className={DATE_TD_CLASS} title={formatDateTime(s.last_seen_at)}>
                  {relTime(s.last_seen_at, { ago: true })}
                </td>
                <td className={`${TD_CLASS} text-right`}>
                  <ConfirmButton
                    pending={busy(s.id)}
                    disabled={pending}
                    onConfirm={() => run(s.id, () => endSessionAction(userId, s.id))}
                    confirmLabel="Confirm"
                    pendingLabel="Signing out…"
                    variant="secondary"
                    aria-label={`Sign out ${s.device_name ?? "unnamed device"}`}
                  >
                    Sign out
                  </ConfirmButton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
