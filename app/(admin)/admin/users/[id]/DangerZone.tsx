"use client";

import { useState, useTransition } from "react";
import { DEFAULT_GRACE_DAYS, formatDateTime, graceRemaining } from "@/app/lib/format";
import {
  buttonClass,
  cx,
  Eyebrow,
  INPUT_CLASS,
  INPUT_DANGER_CLASS,
  Notice,
} from "@/app/components/ui";
import {
  deleteUserAction,
  restoreUserAction,
  type DeleteResult,
} from "./actions";

interface Props {
  userId: string;
  email: string;
  deletedAt: string | null;
  deletionReason: string | null;
  deletedBy: string | null;
}

export function DangerZone(props: Props) {
  const { userId, email, deletedAt, deletionReason, deletedBy } = props;
  const [open, setOpen] = useState<null | "soft" | "force">(null);
  const [result, setResult] = useState<DeleteResult | null>(null);
  const [pending, startTransition] = useTransition();

  if (deletedAt) {
    const grace = graceRemaining(deletedAt);
    return (
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-sm min-w-0">
            <p className="text-red-200 font-semibold">Account scheduled for deletion</p>
            <p className="text-zinc-400 mt-1">
              Deleted {formatDateTime(deletedAt)}
              {deletedBy && <> by {deletedBy}</>}
              {deletionReason && <>: {deletionReason}</>}
            </p>
            <p className={`mt-0.5 ${grace.expired ? "text-red-300 font-semibold" : "text-red-300/80"}`}>{grace.text}</p>
          </div>
          <div className="flex gap-2 shrink-0">
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  startTransition(async () => {
                    await restoreUserAction(userId);
                  });
                }}
                className={buttonClass("success", "sm")}
              >
                {pending ? "Restoring…" : "Restore"}
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setOpen("force");
                  setResult(null);
                }}
                className={buttonClass("danger", "sm")}
              >
                Purge now
              </button>
          </div>
        </div>
        {open === "force" && (
          <ConfirmModal
            mode="force"
            email={email}
            pending={pending}
            result={result}
            onCancel={() => setOpen(null)}
            onSubmit={(fd) => {
              startTransition(async () => {
                const r = await deleteUserAction(userId, fd);
                setResult(r);
                if (r.ok) setOpen(null);
              });
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-sm text-white font-semibold">Delete this account</p>
          <p className="text-sm text-zinc-500 mt-1">
            Deleting locks the account immediately and queues it for permanent
            removal after {DEFAULT_GRACE_DAYS} days by default. You can restore it within the grace
            window.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setOpen("soft");
            setResult(null);
          }}
          className={buttonClass("danger", "md", "shrink-0")}
        >
          Delete account…
        </button>
      </div>
      {open === "soft" && (
        <ConfirmModal
          mode="soft"
          email={email}
          pending={pending}
          result={result}
          onCancel={() => setOpen(null)}
          onSubmit={(fd) => {
            startTransition(async () => {
              const r = await deleteUserAction(userId, fd);
              setResult(r);
              if (r.ok) setOpen(null);
            });
          }}
          onForceInstead={(fd) => {
            fd.set("force", "true");
            startTransition(async () => {
              const r = await deleteUserAction(userId, fd);
              setResult(r);
              if (r.ok) setOpen(null);
            });
          }}
        />
      )}
    </div>
  );
}

function ConfirmModal({
  mode,
  email,
  pending,
  result,
  onCancel,
  onSubmit,
  onForceInstead,
}: {
  mode: "soft" | "force";
  email: string;
  pending: boolean;
  result: DeleteResult | null;
  onCancel: () => void;
  onSubmit: (fd: FormData) => void;
  onForceInstead?: (fd: FormData) => void;
}) {
  const [showForceFields, setShowForceFields] = useState(mode === "force");
  const isForce = mode === "force" || showForceFields;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          fd.set("expected_email", email);
          if (isForce) fd.set("force", "true");
          onSubmit(fd);
        }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-dialog-title"
        className="bg-surface border border-red-500/25 rounded-2xl max-w-md w-full p-7 space-y-5 shadow-2xl shadow-black/60"
      >
        <Eyebrow className="text-red-400">danger zone</Eyebrow>
        <h2 id="delete-dialog-title" className="text-lg font-semibold text-white -mt-3">
          {isForce ? "Permanently delete account" : "Delete account"}
        </h2>
        <p className="text-sm text-zinc-400">
          {isForce ? (
            <>
              This <strong className="text-red-300">cannot be undone</strong>.
              The user row, devices, flags, churn history and sync blobs will be
              removed immediately.
            </>
          ) : (
            <>
              The account will be locked now and purged after {DEFAULT_GRACE_DAYS} days by default.
              You can restore it from this page during the grace window.
            </>
          )}
        </p>

        <label className="block">
          <span className="text-sm text-zinc-300">
            Type the email to confirm:{" "}
            <span className="font-mono text-white">{email}</span>
          </span>
          <input
            name="confirm_email"
            autoComplete="off"
            required
            className={cx(INPUT_DANGER_CLASS, "mt-1.5")}
          />
        </label>

        <label className="block">
          <span className="text-sm text-zinc-300">Reason (optional, logged)</span>
          <input
            name="reason"
            autoComplete="off"
            placeholder="e.g. user request, ToS violation"
            className={cx(INPUT_CLASS, "mt-1.5")}
          />
        </label>

        {isForce && (
          <label className="block">
            <span className="text-sm text-red-300">
              Type <strong className="font-mono">DELETE</strong> to permanently remove:
            </span>
            <input
              name="confirm_delete"
              autoComplete="off"
              required
              className={cx(INPUT_DANGER_CLASS, "mt-1.5")}
            />
          </label>
        )}

        {result && !result.ok && (
          <Notice tone="error" title={`Error: ${result.error}`}>
            {result.message && <p>{result.message}</p>}
            {result.constraint && (
              <p className="opacity-80">
                Blocked by FK constraint:{" "}
                <code className="font-mono">{result.constraint}</code>
              </p>
            )}
          </Notice>
        )}

        <div className="flex items-center justify-between gap-2 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={pending}
            className={buttonClass("ghost", "sm")}
          >
            Cancel
          </button>
          <div className="flex gap-2">
            {mode === "soft" && !showForceFields && (
              <button
                type="button"
                onClick={() => setShowForceFields(true)}
                disabled={pending}
                className="text-xs text-red-400 hover:text-red-300 underline underline-offset-2"
              >
                or purge immediately
              </button>
            )}
            {mode === "soft" && showForceFields && onForceInstead && (
              <button
                type="button"
                disabled={pending}
                onClick={(e) => {
                  const form = e.currentTarget.closest("form");
                  if (!form) return;
                  if (!form.reportValidity()) return;
                  const fd = new FormData(form);
                  fd.set("expected_email", email);
                  onForceInstead(fd);
                }}
                className={buttonClass("danger", "sm", "bg-red-500/80 hover:bg-red-500 text-white hover:text-white")}
              >
                {pending ? "Purging…" : "Purge now"}
              </button>
            )}
            {!showForceFields && (
              <button
                type="submit"
                disabled={pending}
                className={buttonClass("danger", "sm")}
              >
                {pending
                  ? "Working…"
                  : isForce
                    ? "Permanently delete"
                    : "Soft delete"}
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
