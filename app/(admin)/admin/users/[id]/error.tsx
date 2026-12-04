"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition } from "react";
import { buttonClass, Notice, Page } from "@/app/components/ui";

export default function UserPageError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  return (
    <Page width="max-w-xl">
      <Notice
        tone="error"
        title="Not saved"
        actions={
          <>
            <button
              type="button"
              onClick={() => startTransition(() => { router.refresh(); reset(); })}
              className={buttonClass("secondary", "sm")}
            >
              Reload
            </button>
            <Link href="/admin/users" className={buttonClass("ghost", "sm")}>
              ← Users
            </Link>
          </>
        }
      >
        <p>
          The server rejected the last change, or the page failed to load. Nothing from that
          change was applied. Reload to see the user as it is now.
        </p>
        {error.digest && <p className="text-xs font-mono opacity-70 mt-1">digest {error.digest}</p>}
      </Notice>
    </Page>
  );
}
